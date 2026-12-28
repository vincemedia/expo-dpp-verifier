import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { readGeneralPassport, verifyDirectIssueOrigin } from '../src/brc280/reference'
import { generalFor } from '../src/brc280/reference/general'
const file = readFileSync('tests/fixtures/0280-vectors.json')
const vectors = JSON.parse(file.toString())
function replay(x: typeof vectors.histories.funded.input) {
  return readGeneralPassport(x.transactions, x.trust, x.acceptances, x.delegationEvidence, x.fundingTransactions)
}
test('BRC-280 · exact pinned draft and General identity cases', () => {
  assert.equal(
    createHash('sha256').update(file).digest('hex'),
    '5d007a56365a621d51ad6dbe54078928fddd77af6f4c434cb01bef6bcecb5634'
  )
  for (const { product, subject, valid } of vectors.subjects) {
    let actual
    try {
      actual = generalFor(subject).subjectOf(product)
    } catch {}
    assert.equal(actual === subject, valid, subject)
  }
})
for (const name of Object.keys(vectors.histories))
  test('BRC-280 · ' + name, () => {
    const { records, input } = vectors.histories[name]
    const report = replay(input)
    assert.equal(report.continuity, 'verified', report.refusal)
    if (input.confirmation)
      assert.equal(
        verifyDirectIssueOrigin(input.transactions[0], input.trust, input.confirmation, input.fundingTransactions),
        input.trust.assetId
      )
    assert.equal(report.history.length, records.length)
    report.history.forEach((state, i) => {
      const expected = records[i]
      for (const key of ['recordDigest', 'recordId', 'holds', 'findings'] as const)
        assert.deepEqual(state[key] ?? [], expected[key] ?? [])
      assert.equal(state.body.op, expected.op)
      assert.equal(state.body.status, expected.status)
      if (expected.funding) assert.deepEqual(report.checks[i]?.funding, expected.funding)
    })
  })
for (const c of vectors.cases)
  test('BRC-280 challenge · ' + c.id, () => {
    const { input, records } = vectors.histories[c.base]
    const challenge = { ...input, ...c.replace }
    for (const field of c.remove) delete challenge[field]
    const report = replay(challenge)
    assert.equal(report.continuity, c.continuity, report.refusal)
    assert.deepEqual(
      report.history.map(e => e.recordId),
      records.slice(0, c.records).map((e: { recordId: string }) => e.recordId)
    )
  })

import {
  checkBranch,
  adviceFor,
  FUNDED_FORMAT,
  inventoryHash,
  publicProof,
  openProof,
  type Enrollment
} from '../src/brc280/passport'
import { createPassportReader } from '../src/brc280/registry'
import { trial } from '../src/brc280/catalogue'
import { createVerifier } from '../src/client'
import { observationProof, type Statement } from '../src/brc280/observations'
import { PROTOCOL } from '../src/brc280/reference/record'
import { ProtoWallet, PrivateKey, Utils } from '@bsv/sdk'
const funded = vectors.histories.funded.input
const enrollment: Enrollment = { network: 'test', edition: FUNDED_FORMAT, trust: funded.trust }
test('Public proofs omit receipts, bind the trusted inventory, and reveal gaps', () => {
  const proof = publicProof(enrollment, funded)
  assert.equal('acceptances' in proof.branch, false)
  const enrolled = { ...enrollment, inventoryDigest: inventoryHash(proof.manifest) }
  const r = openProof(proof, [enrolled])
  assert.equal(r.continuity, 'incomplete')
  assert.equal(r.firstGap?.position, 1)
  assert.equal(r.status, 'archived')
  assert.equal(r.lastVerified, undefined)
  assert.equal(r.lastPublic, vectors.histories.funded.records[4].recordId)
  assert.equal(r.observedSpends.length, 5)
  assert.equal(openProof(proof, [enrolled], { acceptances: funded.acceptances }).continuity, 'verified')
  assert.throws(() => openProof(proof, []))
  assert.throws(() => openProof(proof, [enrolled, enrolled]))
  assert.throws(() => openProof({ ...proof, trust: enrollment.trust }, [enrolled]))
  const cut = publicProof(enrollment, { ...funded, transactions: funded.transactions.slice(0, 2) })
  assert.throws(() => openProof(cut, [enrolled]))
  assert.throws(() => checkBranch({ ...enrollment, edition: 'dpp-1color@4' }, funded))
  assert.throws(() => checkBranch(enrollment, { ...funded, confirmation: '00' }))
})
test('Reader dispatch never falls back to another edition or network', async () => {
  const client = createPassportReader(
    createVerifier({
      connect() {
        throw Error('unexpected network call')
      }
    }),
    [trial]
  )
  const id = trial.enrollment.trust.passportId
  await assert.rejects(client.verify(id), /Testnet/)
  const check = await client.verify(id, { network: 'test' })
  assert.equal(check.kind, 'brc280')
  if (check.kind === 'brc280') assert.equal(adviceFor(check.report)[0], 'Transfer on hold')
  await assert.rejects(client.replay({ format: 'other' }, new AbortController().signal), /Unsupported/)
})
test('An appointed inspector may sign a finding but cannot release a hold', async () => {
  const r = openProof(trial.proof, [trial.enrollment])
  const last = r.history.at(-1)!
  const signer = new ProtoWallet(PrivateKey.fromRandom())
  const key = (await signer.getPublicKey({ identityKey: true })).publicKey
  const at = last.body.timestamp
  const statement: Statement = {
    format: 'passcheck-observation@1',
    kind: 'inspection',
    network: 'test',
    passportId: r.passportId,
    subject: r.subject,
    assetId: r.assetId,
    recordId: last.recordId,
    recordDigest: last.recordDigest,
    observer: key,
    observedAt: at,
    signedAt: at,
    conclusion: 'passed',
    note: 'Checked brakes'
  }
  const { signature } = await signer.createSignature({
    ...observationProof(r.edition, statement),
    protocolID: PROTOCOL,
    counterparty: 'anyone'
  })
  const entry = { statement, signature: Utils.toHex(signature) }
  const config: Enrollment = {
    ...trial.enrollment,
    observers: [{ key, kind: 'inspection', validFrom: at, validUntil: '2099-01-01T00:00:00.000Z' }]
  }
  const proof = { ...trial.proof.branch, observations: [entry] }
  const verified = checkBranch(config, proof)
  assert.equal(verified.observations[0]?.result, 'verified')
  assert.equal(verified.holds.length, 1)
  assert.equal(checkBranch(trial.enrollment, proof).observations[0]?.result, 'unknown')
  statement.note = 'Changed'
  assert.equal(checkBranch(config, proof).observations[0]?.result, 'failed')
})
