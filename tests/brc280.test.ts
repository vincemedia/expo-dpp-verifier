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
