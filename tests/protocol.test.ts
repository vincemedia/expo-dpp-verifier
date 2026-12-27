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

import { mergeHistory, readHistory } from '../src/history'
import { exportReport } from '../src/findings'
import { connections, SourceError } from '../src/sources'
test('history limits, network isolation and export retain original observations', async () => {
  const r = await run()
  const items = mergeHistory([r], r)
  assert.equal(items.length, 1)
  assert.equal(mergeHistory(items, { ...r, network: 'test' }).length, 2)
  const many = Array.from({ length: 25 }, (_, i) => ({ ...r, subject: r.subject + i }))
  assert.equal(mergeHistory(many, r).length, 20)
  assert.deepEqual(readHistory('bad data'), [])
  const saved = readHistory(JSON.stringify(items))[0]!
  const exported = exportReport(saved, true)
  assert.equal(exported.checkedAt, r.report.checkedAt)
  assert.equal(exported.view, 'saved')
  assert.equal(exported.historyChecks.length, 5)
  assert.equal(exported.evidenceReport.checks.length, 16)
})
test('unrelated QR text never reaches the lookup and a cancelled run cannot emit a report', async () => {
  let requests = 0
  const signal = new AbortController()
  const lookup = async () => {
    requests++
    return hearth
  }
  await assert.rejects(verify('https://unrelated.example', 'main', signal.signal, undefined, { ...service, lookup }))
  assert.equal(requests, 0)
  signal.abort()
  await assert.rejects(
    verify(SIGNED_SAMPLE, 'test', signal.signal, undefined, connections('test', signal.signal)),
    SourceError
  )
})
test('testnet reads go to a dedicated index and use its own trust anchor', async t => {
  const get = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ outputs: [] })))
  await assert.rejects(verify(SIGNED_SAMPLE, 'test', new AbortController().signal), NotFound)
  assert.equal(get.mock.calls.length, 2)
  assert.ok(get.mock.calls.every(c => String(c.arguments[0]) === sources.test.index + '/lookup'))
  assert.notEqual(Object.values(sources.main.operators)[0], Object.values(sources.test.operators)[0])
})

test('discard corrupt saved rows independently, including invalid render values and mismatched subjects', async () => {
  const valid = await run()
  const check = valid.report.checks[0]!
  const reports = [
    null,
    { ...valid, network: 'test' },
    { ...valid, subject: '' },
    { ...valid, facts: [null] },
    { ...valid, entries: [null] },
    { ...valid, entries: [{ ...valid.entries[0], note: {} }] },
    { ...valid, report: { ...valid.report, checkedAt: 'bad time' } },
    ...[{ name: 'unknown' }, { status: 'broken' }, { evidenceRefs: null }, { reasonCode: 4 }].map(change => ({
      ...valid,
      report: { ...valid.report, checks: [{ ...check, ...change }, ...valid.report.checks.slice(1)] }
    })),
    valid
  ]
  const restored = readHistory(JSON.stringify(reports))
  assert.equal(restored.length, 1)
  assert.equal(restored[0]!.subject, valid.subject)
  assert.equal(outcome(restored[0]!), 'passed')
})
test('an oversized report cannot evict readable history or overflow storage', async () => {
  const valid = await run()
  const history = [valid]
  assert.throws(() => mergeHistory(history, { ...valid, facts: [['note', 'a'.repeat(420000)]] }), RangeError)
  assert.deepEqual(history, [valid])
})

test('only a matching tip copy corroborates a missing spend, with one lookup per transaction', async () => {
  const observer: Connections['observer'] = { ...service.observer, observe: async () => ({ result: 'not-found' }) }
  const calls: string[] = []
  const result = await run({
    observer,
    copy: async id => {
      calls.push(id)
      return copies.get(id)
    }
  })
  assert.equal(result.report.observations.latestState, 'observed')
  assert.deepEqual(calls.sort(), [...copies.keys()].sort())
  const tip = result.entries.at(-1)!.id
  for (const replacement of [undefined, 'deadbeef']) {
    const r = await run({ observer, copy: async id => (id === tip ? replacement : copies.get(id)) })
    assert.equal(r.report.observations.latestState, 'unknown')
    assert.equal(outcome(r), replacement ? 'failed' : 'partial')
  }
  const spent = await run({
    copy: async () => undefined,
    observer: { ...observer, observe: async () => ({ result: 'spent', spendingTxid: 'a'.repeat(64) }) }
  })
  assert.equal(spent.report.observations.latestState, 'superseded')
})
