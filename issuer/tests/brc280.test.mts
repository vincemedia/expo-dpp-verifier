import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Transaction, UnlockingScript } from '@bsv/sdk'
import { workspace } from '../workspace.mts'
import { stage, proposal } from '../batches.mts'
import { practiceSnapshot, reviewTransition } from '../brc280.mts'
import { verifyInspection } from '../inspection.mts'
import { openProof, checkBranch } from '../../src/brc280/passport.ts'
const vectors = JSON.parse(readFileSync(new URL('../../tests/fixtures/0280-vectors.json', import.meta.url), 'utf8'))
test('Studio issues an isolated signed practice snapshot once per draft, without touching its journal', async () => {
  const w = await workspace({}, ':memory:')
  try {
    const b = await stage(
      w,
      {
        batchId: 'test',
        csv: 'reference,serial,name,category,material,careNote,manufacturer,manufacturerContact\n123456789,0001,Coat,Clothing,Wool,Hand wash,Workshop,hello@example.org'
      },
      'operator'
    )
    const d = await w.write(await proposal(w, b.id, 0))
    const result = await practiceSnapshot(w, d.id, d.tip)
    assert.deepEqual(result, await practiceSnapshot(w, d.id, d.tip))
    assert.notEqual(result.enrollment.trust.passportId, d.id)
    assert.throws(() => openProof(result.proof, []))
    const report = openProof(result.proof, [result.enrollment])
    assert.equal(report.continuity, 'verified')
    assert.equal(report.subject, 'item:' + d.gtin + '/0001')
    assert.equal(report.product?.name, 'Coat')
    assert.equal((await w.get(d.id)).states.length, 1)
    await assert.rejects(practiceSnapshot(w, d.id, 'stale'), /current/)
    await assert.rejects(practiceSnapshot({ ...w, live: true }, d.id, d.tip), /local practice/)
  } finally {
    await w.close()
  }
})
for (const [name, index, edition] of [
  ['managed', 4, 'dpp-1color@5'],
  ['exceptional-transfer', 5, 'dpp-1color@7'],
  ['funded', 1, 'dpp-1color@8']
] as const) {
  test('Wallet preflight checks ' + name + ' layouts and the review window', () => {
    const x = vectors.histories[name].input
    const e = { network: 'test' as const, edition, trust: x.trust }
    const branch = { transactions: x.transactions.slice(0, index), fundingTransactions: x.fundingTransactions }
    const time = checkBranch(e, x, x).history[index]!.body.timestamp
    const signed = x.transactions[index],
      tx = Transaction.fromHex(signed)
    const unsigned = new Transaction(
      tx.version,
      tx.inputs.map(i => ({ ...i, unlockingScript: new UnlockingScript() })),
      tx.outputs,
      tx.lockTime
    ).toHex()
    const preview = reviewTransition(unsigned, e, branch, x, time)
    assert.equal(preview.body.timestamp, time)
    if (name === 'exceptional-transfer') assert.ok(preview.carriedHolds?.length)
    if (name === 'managed') assert.equal(preview.body.custodian, undefined)
    if (name === 'funded') assert.ok(preview.funding?.feeSatoshis)
    assert.throws(() => reviewTransition(signed, e, branch, x, time), /already-signed/)
    assert.throws(() => reviewTransition(unsigned, e, branch, x, preview.body.expiresAt), /outside-review-window/)
  })
}
test('Missing EPCIS evidence never produces a verified inspection', async () => {
  const { records, input } = vectors.histories.funded
  const r = await verifyInspection(
    input,
    input.trust,
    { recordId: records[0].recordId, eventId: 'missing', anchorPoint: '', anchoredBy: '' },
    {}
  )
  assert.equal(r.outcome, 'unknown')
  assert.equal(r.checks.inclusion, 'unknown')
})

// Exercise the full inspection with an operator-provisioned GS1 directory.
// The test has synthetic keys, an anchor and a local header fixture. Never fetch at verification time.
import { PrivateKey, ProtoWallet, MerklePath } from '@bsv/sdk'
import {
  buildEpcisLifecycleClaim,
  signEpcisLifecycleClaim,
  epcisLifecycleClaimBytes,
  buildEpcisLifecycleAnchors
} from '@bsv/dpp-credentials/epcis-lifecycle'
import { didKeyFromIdentityKey } from '@bsv/dpp-protocol'
import { capture, inspectionRules } from '../inspection.mts'
import { digest } from '../../src/brc280/reference/record.ts'
test(
  'Independent inspection requires authenticated appointment, exact captured event and trusted header',
  { skip: !process.env.DPP_GS1_ARTEFACTS_DIR },
  async () => {
    const x = vectors.histories.funded.input
    const { trust } = x
    const state = checkBranch({ network: 'test', edition: 'dpp-1color@8', trust }, x, x).history[1]!
    const observerWallet = new ProtoWallet(PrivateKey.fromRandom()),
      anchorWallet = new ProtoWallet(PrivateKey.fromRandom())
    const identityKey = (await observerWallet.getPublicKey({ identityKey: true })).publicKey
    const anchoredBy = (await anchorWallet.getPublicKey({ identityKey: true })).publicKey
    const eventId = 'https://inspections.example/events/012'
    const observer = { identityKey, validFrom: '2026-12-19T10:00:00.000Z', validUntil: '2026-12-19T11:00:00.000Z' }
    const event = {
      type: 'ObjectEvent',
      action: 'OBSERVE',
      disposition: 'non_conformant',
      bizStep: 'inspecting',
      eventTime: '2026-12-19T10:15:00.000Z',
      eventTimeZoneOffset: '+00:00',
      eventID: eventId,
      epcList: [trust.subject]
    }
    const source = capture(state, trust.assetId, event)
    const claim = buildEpcisLifecycleClaim({
      event,
      issuer: didKeyFromIdentityKey(identityKey),
      assertedRole: 'observer',
      authorityScope: [trust.passportId],
      issuedAt: '2026-12-19T10:20:00.000Z',
      bindings: [{ passportId: trust.passportId, field: 'epcList', level: 'instance', identifier: trust.subject }],
      source: {
        relation: 'captured',
        sourceDigest: digest(source),
        mediaType: 'application/json',
        eventPointer: '/event'
      }
    })
    const signed = await signEpcisLifecycleClaim(claim, observerWallet, inspectionRules(trust, { eventId, observer }))
    const [lockingScript] = await buildEpcisLifecycleAnchors(signed, anchoredBy, anchorWallet)
    const tx = new Transaction()
    tx.addInput({ sourceTXID: '45'.repeat(32), sourceOutputIndex: 0, unlockingScript: new UnlockingScript() })
    tx.addOutput({ satoshis: 1, lockingScript })
    const hash = tx.id('hex')
    const policy = { recordId: state.recordId, eventId, observer, anchorPoint: hash + ':0', anchoredBy }
    const proof = new MerklePath(900010, [
      [
        { offset: 0, hash: 'ab'.repeat(32) },
        { offset: 1, hash, txid: true }
      ]
    ])
    const headers = {
      currentHeight: async () => 900100,
      isValidRootForHeight: async (root: string, height: number) =>
        height === 900010 && root === proof.computeRoot(hash)
    }
    const evidence = {
      source: Uint8Array.from(source),
      claim: Uint8Array.from(epcisLifecycleClaimBytes(signed)),
      anchor: tx.toHex(),
      proof: proof.toHex()
    }
    const report = await verifyInspection(x, trust, policy, evidence, { headers })
    assert.equal(report.outcome, 'verified', JSON.stringify(report))
    assert.equal(report.disposition, 'non_conformant')
    assert.equal((await verifyInspection(x, trust, policy, evidence)).outcome, 'unknown')
    assert.equal(
      (await verifyInspection(x, trust, { ...policy, observer: undefined }, evidence, { headers })).outcome,
      'unknown'
    )
    evidence.source[0] ^= 1
    assert.equal((await verifyInspection(x, trust, policy, evidence, { headers })).outcome, 'failed')
  }
)
