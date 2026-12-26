import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Transaction } from '@bsv/sdk'
import {
  verifyPassportEvidence,
  type PublisherPolicy,
  type EvidencePolicy,
  type ExpectedSubject,
  type ObservationSource,
  type PassportEvidence
} from '@bsv/dpp-protocol'
import { verify, outcome, statusOf } from '../src/verify'
import { sources, type Connections, NotFound } from '../src/sources'
import { SAMPLE, SIGNED_SAMPLE, EvidenceError } from '../src/identity'
const fixture = (file: string) => JSON.parse(readFileSync('tests/fixtures/' + file + '.json', 'utf8'))
type Vector = {
  id: string
  expectedSubject: ExpectedSubject
  report: unknown
  evidence: Omit<PassportEvidence, 'tokenHistory' | 'alternativeHistories'> & {
    tokenHistory: string[]
    alternativeHistories?: string[][]
  }
  policy: Omit<EvidencePolicy, 'chainTracker'>
  observers?: ObservationSource[]
}
const vectors = fixture('evidence-v2') as { cases: Vector[]; checkedAt: string }
const parse = (hex: string[]) => hex.map(x => Transaction.fromHex(x))
for (const v of vectors.cases)
  test('BSVA · ' + v.id, async () => {
    const { tokenHistory, alternativeHistories, ...rest } = v.evidence
    const result = await verifyPassportEvidence(
      { ...rest, tokenHistory: parse(tokenHistory), alternativeHistories: alternativeHistories?.map(parse) },
      v.expectedSubject,
      {
        ...v.policy,
        chainTracker: 'scripts only',
        checkedAt: vectors.checkedAt,
        observers: v.observers?.map(({ id, kind, ...answer }) => ({ id, kind, observe: async () => answer }))
      }
    )
    assert.deepEqual(JSON.parse(JSON.stringify(result)), v.report)
  })
const hearth = fixture('hearth')
const copies = new Map<string, string>()
for (const o of hearth.outputs) {
  const tx = Transaction.fromBEEF(o.beef)
  copies.set(tx.id('hex'), tx.toHex())
}
const service: Connections = {
  lookup: async q => ('gs1Key' in q || q.passportId === SIGNED_SAMPLE ? hearth : { outputs: [] }),
  copy: async id => copies.get(id),
  policy: async () => ({ chain: fixture('policy') as PublisherPolicy[], operatorIdentityKeys: sources.main.operators }),
  chainTracker: { isValidRootForHeight: async () => true, currentHeight: async () => 0 },
  observer: { kind: 'spend-status', id: 'fixture', observe: async () => ({ result: 'unspent' }) }
}
const run = (options: Partial<Connections> = {}) =>
  verify(SAMPLE, 'main', new AbortController().signal, undefined, { ...service, ...options })
test('on-device decision needs all checks, regardless of record name', async () => {
  const r = await run()
  assert.equal(r.name, 'Hearth 10')
  assert.equal(r.entries.length, 3)
  assert.equal(r.report.checks.length, 16)
  assert.equal(outcome(r), 'passed')
  assert.equal(statusOf(r, 'issuerAuthority'), 'unknown')
  assert.equal(statusOf(r, 'schema'), 'unknown')
  assert.equal(outcome(await run({ copy: async () => undefined })), 'partial')
  assert.equal(outcome(await run({ copy: async () => 'deadbeef' })), 'failed')
  assert.equal(outcome(await run({ policy: async () => undefined })), 'partial')
  assert.equal(
    outcome(await run({ chainTracker: { ...service.chainTracker, isValidRootForHeight: async () => false } })),
    'failed'
  )
  assert.equal(
    outcome(
      await run({
        chainTracker: {
          ...service.chainTracker,
          isValidRootForHeight: async () => {
            throw Error()
          }
        }
      })
    ),
    'partial'
  )
  assert.equal(
    outcome(
      await run({
        observer: { ...service.observer, observe: async () => ({ result: 'spent', spendingTxid: 'a'.repeat(64) }) }
      })
    ),
    'review'
  )
})
test('refuse unknown subjects, empty, duplicated and malformed answer sets', async () => {
  await assert.rejects(run({ lookup: async () => hearth }), EvidenceError)
  await assert.rejects(run({ lookup: async () => ({ outputs: [] }) }), NotFound)
  await assert.rejects(
    run({ lookup: async () => ({ outputs: [...hearth.outputs, ...hearth.outputs] }) }),
    EvidenceError
  )
  await assert.rejects(run({ lookup: async () => ({ outputs: [{ beef: [999] }] }) }), EvidenceError)
})
