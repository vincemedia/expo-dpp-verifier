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
import { checkScene, type CheckScene } from '../src/checkArt'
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
test('progress art follows lookup and verification without restarting for each copy', async () => {
  for (const link of [SAMPLE, SIGNED_SAMPLE]) {
    const scenes: CheckScene[] = []
    const result = await verify(
      link,
      'main',
      new AbortController().signal,
      (message, step) => {
        const scene = checkScene(step, message)
        if (scene !== scenes.at(-1)) scenes.push(scene)
      },
      service
    )
    assert.equal(outcome(result), 'passed')
    assert.deepEqual(scenes, ['find', ...(link === SAMPLE ? ['lookup'] : []), 'history', 'updates', 'compare'])
  }
})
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
  const urls = get.mock.calls.map(c => String(c.arguments[0]))
  assert.deepEqual(
    urls.sort(),
    ['/lookup', '/lookup', '/publisher-policy'].map(path => sources.test.index + path)
  )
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

test('a preview follows binding, precedes the policy response and contains no verdict', async () => {
  let started = false
  let release!: () => void
  const waiting = new Promise<void>(resolve => {
    release = resolve
  })
  const previews: string[] = []
  const r = await verify(
    SAMPLE,
    'main',
    new AbortController().signal,
    (_, __, preview) => {
      if (!preview) return
      previews.push(preview.name)
      assert.equal(preview.count, 3)
      assert.equal(preview.subject, SIGNED_SAMPLE)
      assert.ok(!('report' in preview))
      release()
    },
    {
      ...service,
      policy: async () => {
        started = true
        await waiting
        return service.policy()
      },
      lookup: async q => {
        assert.equal(started, true)
        return service.lookup(q)
      }
    }
  )
  assert.deepEqual(previews, [r.name])
  await assert.rejects(
    verify(
      'https://different.example/01/09522156492290/21/792B7797E3D8',
      'main',
      new AbortController().signal,
      (_, __, preview) => {
        if (preview) previews.push(preview.name)
      },
      { ...service, lookup: async () => hearth }
    ),
    EvidenceError
  )
  assert.equal(previews.length, 1)
})
test('cancelling after a preview prevents a fresh verdict and further explorer reads', async () => {
  const previous = await run()
  const before = structuredClone(previous)
  const controller = new AbortController()
  let reads = 0
  await assert.rejects(
    verify(
      SAMPLE,
      'main',
      controller.signal,
      (_, __, preview) => {
        if (preview) controller.abort()
      },
      {
        ...service,
        chainTracker: {
          ...service.chainTracker,
          isValidRootForHeight: async () => {
            reads++
            return true
          }
        },
        copies: async () => {
          reads++
          return copies
        }
      },
      { previous }
    ),
    SourceError
  )
  assert.equal(reads, 0)
  assert.deepEqual(previous, before)
})
test('the tip and journey share a batch but each run requires fresh evidence', async () => {
  const records = new Map(copies)
  let requests = 0
  const batch = () =>
    run({
      copies: async ids => {
        requests++
        assert.deepEqual([...ids].sort(), [...copies.keys()].sort())
        return records
      },
      copy: async () => {
        throw Error('unexpected single request')
      }
    })
  const first = await batch()
  assert.equal(outcome(first), 'passed')
  const tip = first.entries.at(-1)!.id
  records.delete(tip)
  const incomplete = await batch()
  assert.equal(incomplete.report.observations.latestState, 'unknown')
  assert.equal(outcome(incomplete), 'partial')
  records.set(tip, 'deadbeef')
  assert.equal(outcome(await batch()), 'failed')
  assert.equal(requests, 3)
  assert.equal(outcome(await run({ copies: async () => undefined })), 'passed')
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

test('rechecking uses only the signed ID, pins genesis and permits an extended history', async () => {
  const previous = await run({
    lookup: async q => ('gs1Key' in q ? { ...hearth, outputs: hearth.outputs.slice(0, 1) } : { outputs: [] })
  })
  assert.equal(previous.entries.length, 1)
  const queries: unknown[] = []
  const lookup: Connections['lookup'] = async q => {
    queries.push(q)
    return service.lookup(q)
  }
  const r = await verify(SAMPLE, 'main', new AbortController().signal, undefined, { ...service, lookup }, { previous })
  assert.deepEqual(queries, [{ passportId: SIGNED_SAMPLE }])
  assert.equal(outcome(r), 'passed')
  assert.deepEqual(r.report.expectedSubject.expectedGenesisOutpoint, { txid: previous.entries[0]!.id, outputIndex: 0 })
  assert.equal(readHistory(JSON.stringify([r])).length, 1)
  await assert.rejects(
    verify(SAMPLE, 'test', new AbortController().signal, undefined, service, { previous }),
    EvidenceError
  )
})
test('rechecking rejects truncated or replaced history without falling back to discovery', async () => {
  const previous = await run()
  const check = (outputs: unknown[]) =>
    verify(
      SAMPLE,
      'main',
      new AbortController().signal,
      undefined,
      {
        ...service,
        lookup: async q => {
          assert.deepEqual(q, { passportId: SIGNED_SAMPLE })
          return { outputs }
        }
      },
      { previous }
    )
  await assert.rejects(check([]), NotFound)
  await assert.rejects(check(hearth.outputs.slice(0, 1)), EvidenceError)
  previous.entries[1]!.id = 'a'.repeat(64)
  await assert.rejects(check(hearth.outputs), EvidenceError)
})
test('discard cached outpoints that disagree with the original protocol report', async () => {
  const r = await run()
  const bad = [
    { out: -1 },
    { out: 1 },
    { id: 'b'.repeat(64) },
    { id: r.entries[0]!.id },
    { copy: 'not-applicable' }
  ].map(change => ({
    ...r,
    entries: [r.entries[0], { ...r.entries[1], ...change }, r.entries[2]]
  }))
  const wrongTip = { ...r, report: { ...r.report, suppliedTip: null } }
  const partial = await run({ copy: async () => undefined })
  const failed = await run({ chainTracker: { ...service.chainTracker, isValidRootForHeight: async () => false } })
  const saved = readHistory(JSON.stringify([...bad, wrongTip, r, partial, failed]))
  assert.deepEqual(saved.map(outcome), ['passed', 'partial', 'failed'])
})

import { filterHistory, keepPrevious, savedFor, searchHistory } from '../src/history'
import { recheckSummary } from '../src/findings'
test('a partial check only preserves a stronger result for the very same history', async () => {
  const r = await run(),
    partial = await run({ copy: async () => undefined }),
    failed = await run({ copy: async () => 'deadbeef' })
  assert.equal(keepPrevious(r, partial), true)
  assert.equal(keepPrevious(r, failed), false)
  assert.equal(keepPrevious(failed, r), false)
  assert.equal(keepPrevious({ ...r, network: 'test' }, partial), false)
  const shorter = { ...r, entries: r.entries.slice(0, 2) }
  assert.equal(keepPrevious(shorter, partial), false)
  assert.match(recheckSummary(shorter, r), /1 new journey entry/)
  assert.match(recheckSummary(r, partial), /Transaction copies changed from passed to not checked/)
})
test('history counts reflect the search before filtering, including review and missing evidence', async () => {
  const passed = await run()
  const review = structuredClone(passed)
  review.report.observations.latestState = 'superseded'
  const partial = await run({ copy: async () => undefined })
  const failed = await run({ copy: async () => 'deadbeef' })
  const items = [failed, partial, passed, review]
  const { counts, visible } = filterHistory(items, 'hearth e3d8', 'review')
  assert.deepEqual(counts, { all: 4, passed: 1, partial: 1, failed: 1, review: 1 })
  assert.deepEqual(visible, [review])
  assert.deepEqual(filterHistory(items, '', 'all').visible, items)
  assert.deepEqual(filterHistory([passed], '', 'failed').visible, [])
  assert.equal(filterHistory(items, 'no match', 'partial').counts.all, 0)
})
test('history search combines terms and offline matches respect network, host and exact mode', async () => {
  const r = await run()
  for (const q of ['hearth e3d8', '09522156492290', r.entries[1]!.id.slice(0, 17), 'MAINNET'])
    assert.deepEqual(searchHistory([r], q), [r])
  assert.deepEqual(searchHistory([r], 'testnet'), [])
  assert.equal(savedFor([r], SAMPLE + '?private=1', 'main', false), r)
  assert.equal(savedFor([r], SAMPLE, 'main', true), undefined)
  assert.equal(savedFor([r], SIGNED_SAMPLE, 'test', true), undefined)
  assert.equal(savedFor([r], SAMPLE.replace('dpp.bsvblockchain.tech', 'other.example'), 'main', false), undefined)
  assert.equal(
    savedFor([r, { ...r, subject: SIGNED_SAMPLE.replace('dpp.bsvb.net', 'id.gs1.org') }], SAMPLE, 'main', false),
    undefined
  )
})

import { labelDifference, shareSummary, journeyTitle, referenceIndex, explanation, extraIssues } from '../src/findings'
test('evidence links only exact transaction IDs and matching passport outputs to journey events', async () => {
  const { entries, report } = await run()
  const first = entries[0]!
  assert.equal(journeyTitle(first), 'Passport issued')
  assert.equal(journeyTitle({ ...first, op: 'UPDATE', note: 'Serviced' }), 'Serviced')
  assert.equal(journeyTitle({ ...first, op: 'RETIRE' }), 'Passport retired')
  const refs = report.checks.find(c => c.name === 'actorSignatures')!.evidenceRefs
  assert.deepEqual(
    refs.map(ref => referenceIndex(entries, ref)),
    [0, 1, 2]
  )
  assert.equal(referenceIndex(entries, first.id), 0)
  assert.equal(referenceIndex(entries, first.id + ':' + first.out), 0)
  assert.equal(referenceIndex(entries, first.id + ':' + (first.out + 1)), -1)
  assert.equal(referenceIndex(entries, first.id.slice(1)), -1)
  assert.equal(referenceIndex(entries, 'other'), -1)
})
test('a problem outside the five checks stays visible without a misleading perfect score', async () => {
  const result = await run()
  assert.deepEqual(extraIssues(result), [])
  const format = result.report.checks.find(c => c.name === 'recordEncoding')!
  format.status = 'unknown'
  assert.equal(outcome(result), 'partial')
  assert.deepEqual(extraIssues(result), [format])
  assert.match(explanation(result), /Try again later/)
  assert.match(shareSummary(result, true), /Record format — Not checked/)
  assert.doesNotMatch(shareSummary(result, true), /5 of 5 passed/)
  format.status = 'pass'
  const authority = result.report.checks.find(c => c.name === 'issuerAuthority')!
  authority.status = 'fail'
  assert.equal(outcome(result), 'failed')
  assert.deepEqual(extraIssues(result), [authority])
  assert.match(shareSummary(result, false), /Issuer authority — Failed/)
  assert.match(explanation(result), /Don’t rely/)
  authority.status = 'unknown'
  result.report.observations.latestState = 'conflicting'
  assert.equal(outcome(result), 'review')
  assert.match(shareSummary(result, false), /Ask the seller/)
  assert.doesNotMatch(shareSummary(result, false), /5 of 5 passed/)
})
test('the text summary includes time, limits and check outcomes without exporting identifiers', async () => {
  const result = await run()
  const summary = shareSummary(result, true)
  assert.ok(summary.includes('Saved check · ' + result.report.checkedAt))
  assert.ok(summary.includes('5 of 5 passed'))
  assert.match(summary, /doesn’t prove the item is genuine/)
  for (const field of [
    result.requested,
    result.subject,
    '792B7797E3D8',
    result.entries[0]!.id,
    result.entries[0]!.actor
  ])
    assert.equal(summary.includes(field), false)
  const failed = await run({ copy: async () => 'deadbeef' })
  assert.match(shareSummary(failed, false), /Matching copies — Failed/)
  assert.match(shareSummary(failed, false), /Checks failed/)
})
test('comparison reports the first exact difference and preserves meaningful spaces, case and zeros', () => {
  assert.equal(labelDifference('001A', '001A'), undefined)
  assert.match(labelDifference('001A', '001a')!, /character 4/)
  assert.match(labelDifference('001A', '01A')!, /character 2/)
  assert.match(labelDifference('001A', '001A ')!, /Extra/)
  assert.match(labelDifference('A B', 'A ')!, /shorter/)
})
test('saved evidence references must be displayable strings', async () => {
  const result = await run()
  const check = result.report.checks.find(c => c.name === 'inclusion')!
  Object.assign(check, { evidenceRefs: [{}] })
  assert.deepEqual(readHistory(JSON.stringify([result])), [])
})

import { replayEvidence } from '../src/verify'
import { togglePin } from '../src/history'
import { issuerFor, validateProduct } from '../src/trust'
test('a portable replay verifies signatures, never inherits online status or issuer settings', async t => {
  const r = await run()
  const b = JSON.parse(JSON.stringify(r.bundle))
  t.mock.method(globalThis, 'fetch', async () => {
    throw Error('Network forbidden')
  })
  await assert.rejects(replayEvidence({ ...b, report: r.report, issuer: 'untrusted' }, new AbortController().signal), {
    code: 'INVALID_FILE'
  })
  const replay = await replayEvidence(b, new AbortController().signal)
  assert.equal(replay.offline, true)
  assert.equal(statusOf(replay, 'actorSignatures'), 'pass')
  assert.equal(statusOf(replay, 'publisherSignatures'), 'pass')
  assert.equal(statusOf(replay, 'issuerAuthority'), 'unknown')
  assert.equal(statusOf(replay, 'inclusion'), 'unknown')
  assert.equal(statusOf(replay, 'copies'), 'unknown')
  assert.equal(outcome(replay), 'partial')
  assert.equal(replay.report.observations.latestState, 'unknown')
  assert.equal((globalThis.fetch as any).mock.callCount(), 0)
  await assert.rejects(replayEvidence({ ...b, subject: 'unrelated' }, new AbortController().signal))
  await assert.rejects(
    replayEvidence({ ...b, records: [{ beef: '?!', outputIndex: 0 }] }, new AbortController().signal)
  )
})
test('issuer grants are bound to a network, exact subject and genesis key', async () => {
  const r = await run()
  const directory = JSON.stringify([{ name: 'Example', network: 'main', subject: r.subject, key: r.entries[0]!.actor }])
  assert.equal(issuerFor('test', r.subject, directory), undefined)
  assert.equal(issuerFor('main', 'another', directory), undefined)
  const before = process.env.EXPO_PUBLIC_ISSUER_DIRECTORY
  try {
    process.env.EXPO_PUBLIC_ISSUER_DIRECTORY = directory
    assert.equal(statusOf(await run(), 'issuerAuthority'), 'pass')
    process.env.EXPO_PUBLIC_ISSUER_DIRECTORY = directory.replace(
      r.entries[0]!.actor,
      sources.main.operators['BSV Blockchain Mainnet']
    )
    assert.equal(statusOf(await run(), 'issuerAuthority'), 'fail')
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_ISSUER_DIRECTORY
    else process.env.EXPO_PUBLIC_ISSUER_DIRECTORY = before
  }
})
test('declared schemas are version specific and retired profiles stay unknown', async () => {
  const payload = {
    profile: 'general',
    profileVersion: 1,
    payloadPublic: '{"profile":"general","profile_version":1}',
    stateIndex: 0,
    ref: 'a'.repeat(64) + ':0',
    passportId: 'test'
  }
  assert.equal((await validateProduct(payload)).status, 'pass')
  assert.equal((await validateProduct({ ...payload, profileVersion: 2 })).status, 'fail')
  assert.equal((await validateProduct({ ...payload, profile: 'battery', profileVersion: 4 })).status, 'unknown')
})
test('pins survive rechecks and the 20 item limit', async () => {
  const r = await run()
  let rows = togglePin([r], r)
  for (let i = 0; i < 24; i++) rows = mergeHistory(rows, { ...r, subject: r.subject + i })
  assert.equal(rows[0]!.subject, r.subject)
  assert.equal(mergeHistory(rows, r)[0]!.pinned, true)
  assert.equal(togglePin(rows, r)[0]!.pinned, false)
})

import { recency, differences } from '../src/findings'
test('a later retirement and changed facts remain visible even with matching history', async () => {
  const r = await run()
  const second = {
    ...r,
    entries: [...r.entries, { ...r.entries.at(-1)!, op: 'RETIRE' }],
    facts: [...r.facts, ['Model', 'A2'] as [string, string]]
  }
  assert.equal(recency(second), 'Passport retired')
  assert.ok(differences(r, second).some(c => c.to === 'Passport retired'))
  assert.ok(differences(r, second).some(c => c.to === 'A2'))
})
test('100-entry reports fit, search, compare and export within a bounded local budget', async t => {
  const r = await run()
  const full = {
    ...r,
    entries: Array.from({ length: 100 }, (_, i) => ({
      ...r.entries[0]!,
      id: i.toString(16).padStart(64, '0'),
      note: 'a'.repeat(160)
    }))
  }
  const start = performance.now()
  const items = mergeHistory([], full)
  for (let i = 0; i < 50; i++) {
    assert.equal(searchHistory(items, 'Hearth').length, 1)
    assert.deepEqual(differences(full, full), [])
    assert.equal(JSON.parse(JSON.stringify(exportReport(full, true))).journey.length, 100)
  }
  const elapsed = performance.now() - start
  t.diagnostic('50 report operations in ' + Math.round(elapsed) + ' ms on host')
  assert.ok(elapsed < 3000)
})
test('malformed stored source details and replay files cannot reach native report controls', async () => {
  const good = await run()
  const corrupt = [
    { ...good, headers: { '10': { name: 'both' } } },
    { ...good, headers: { '10': 'unrecognised' } },
    { ...good, bundle: { ...good.bundle, records: [] } },
    { ...good, bundle: { ...good.bundle, records: [null, null, null] } },
    { ...good, bundle: { ...good.bundle, subject: 'unrelated' } }
  ]
  const items = readHistory(JSON.stringify([...corrupt, good]))
  assert.equal(items.length, 1)
  assert.equal(items[0]!.subject, good.subject)
})

test('organisation grants require an exact origin and GTIN, and revocation wins over all matching grants', async () => {
  const sample = await run()
  const key = sample.entries[0]!.actor
  const row = {
    network: 'main',
    origin: 'https://dpp.bsvb.net',
    gtin: '09522156492290',
    name: 'Test manufacturer',
    key
  }
  const group = JSON.stringify([row])
  assert.deepEqual(issuerFor('main', sample.subject, group)?.keys, [key])
  for (const subject of [
    sample.subject + '/other',
    sample.subject.replace('952', '953'),
    sample.subject.replace('.net', '.net.example'),
    sample.subject + '?extra=1'
  ])
    assert.equal(issuerFor('main', subject, group), undefined)
  assert.equal(issuerFor('test', sample.subject, group), undefined)
  assert.throws(() => issuerFor('main', sample.subject, JSON.stringify([{ ...row, subject: sample.subject }])))
  const before = process.env.EXPO_PUBLIC_ISSUER_DIRECTORY
  try {
    process.env.EXPO_PUBLIC_ISSUER_DIRECTORY = group
    assert.equal(statusOf(await run(), 'issuerAuthority'), 'pass')
    const deny = { network: 'main', revoked: true, key }
    for (const rows of [[row, deny], [deny]]) {
      process.env.EXPO_PUBLIC_ISSUER_DIRECTORY = JSON.stringify(rows)
      const r = await run()
      assert.equal(statusOf(r, 'issuerAuthority'), 'fail')
      assert.equal(outcome(r), 'failed')
      assert.equal(r.issuer, undefined)
      assert.equal(r.issuerRevoked, true)
    }
  } finally {
    if (before === undefined) delete process.env.EXPO_PUBLIC_ISSUER_DIRECTORY
    else process.env.EXPO_PUBLIC_ISSUER_DIRECTORY = before
  }
})

import { assess } from '../src/assessment'
test('a label mismatch changes guidance and sharing without changing the saved evidence', async () => {
  const r = await run()
  const original = JSON.stringify(r)
  assert.equal(assess(r).title, 'We can’t confirm who issued this')
  assert.equal(assess(r, 'match').severity, 'review')
  assert.equal(assess(r, 'mismatch').severity, 'failed')
  assert.match(shareSummary(r, false, 'mismatch'), /Serial numbers differ/)
  assert.match(shareSummary(r, false, 'mismatch'), /History checks passed/)
  assert.equal(JSON.stringify(r), original)
  r.issuer = 'Approved company'
  r.report.checks.find(c => c.name === 'issuerAuthority')!.status = 'pass'
  assert.equal(assess(r, 'match').title, 'Product format unchecked')
  r.report.checks.find(c => c.name === 'schema')!.status = 'pass'
  assert.equal(assess(r).severity, 'review')
  assert.equal(assess(r, 'match').severity, 'passed')
  r.report.observations.latestState = 'unknown'
  assert.equal(assess(r, 'match').severity, 'review')
  r.entries.at(-1)!.op = 'RETIRE'
  assert.equal(assess(r, 'match').title, 'Passport retired')
  r.issuerRevoked = true
  assert.equal(assess(r, 'match').severity, 'failed')
})

import { productNotes } from '../src/productUse'
test('repair and resale help is scoped to the item and never silently shares contact details', async () => {
  const r = await run()
  r.facts.push(['Contact', 'example@private.invalid'])
  const notes = productNotes(r, 'en', 'unchecked', true)!
  assert.match(notes.repair, /792B7797E3D8/)
  assert.match(notes.resale, /Saved report/)
  assert.match(notes.resale, /We can’t confirm who issued this/)
  assert.doesNotMatch(notes.resale, /792B7797E3D8/)
  assert.doesNotMatch(notes.repair + notes.resale, /private.invalid/)
  assert.equal(productNotes(r, 'en', 'mismatch', false), undefined)
  r.entries.at(-1)!.op = 'RETIRE'
  assert.equal(productNotes(r, 'en', 'match', false), undefined)
})

import { reviewIssuer, parseReview } from '../scripts/issuerReview'
test('Studio requests can only propose an exact grant for a corroborated, live first entry', async () => {
  const r = await run()
  const first = r.entries[0]!
  const request = {
    name: 'Example',
    subject: r.subject,
    network: r.network,
    key: first.actor,
    firstTransaction: first.id,
    origin: 'https://extra.example',
    revoked: true
  }
  const check = async (input: unknown) =>
    reviewIssuer(input, new AbortController().signal, async (...args) => {
      assert.deepEqual(args[5], { exact: true })
      return r
    })
  const { name, subject, key, network } = request
  assert.deepEqual(await check(request), { name, subject, key, network })
  for (const field of [
    { name: '' },
    { subject: subject + '?foo=1' },
    { network: 'dev' },
    { key: '123' },
    { subject: 'http://example.test/01/123/21/abc' }
  ])
    assert.throws(() => parseReview({ ...request, ...field }))
  for (const field of [{ network: 'test' }, { key: '03' + 'b'.repeat(64) }, { firstTransaction: 'f'.repeat(64) }])
    await assert.rejects(check({ ...request, ...field }))
  r.entries.at(-1)!.op = 'RETIRE'
  await assert.rejects(check(request))
})

test('saved reports accept only recognised lookup and policy origins', async t => {
  const original = process.env.EXPO_PUBLIC_DPP_MAIN_BACKUP
  t.after(() => {
    if (original === undefined) delete process.env.EXPO_PUBLIC_DPP_MAIN_BACKUP
    else process.env.EXPO_PUBLIC_DPP_MAIN_BACKUP = original
  })
  const replica = 'https://spare.example'
  process.env.EXPO_PUBLIC_DPP_MAIN_BACKUP = replica
  const r = await run({ used: { lookup: replica, policy: sources.main.index } })
  assert.equal(readHistory(JSON.stringify([r]))[0]?.source, replica)
  for (const field of [
    { source: 'https://other.invalid' },
    { policySource: {} },
    { policySource: sources.test.index }
  ]) {
    assert.equal(readHistory(JSON.stringify([{ ...r, ...field }])).length, 0)
  }
})

import { createVerifier } from '../src/client'
test('repeat checks reuse historical bytes only, always refresh the tip, policy, spend and header evidence', async () => {
  let reads = 0,
    policies = 0,
    spends = 0,
    headers = 0,
    bad = false
  const client = createVerifier({
    connect: () => ({
      ...service,
      copy: async id => {
        reads++
        return bad ? '00' : copies.get(id)
      },
      policy: async () => {
        policies++
        return service.policy()
      },
      observer: {
        ...service.observer,
        observe: async () => {
          spends++
          return { result: 'unspent' }
        }
      },
      chainTracker: {
        ...service.chainTracker,
        isValidRootForHeight: async () => {
          headers++
          return true
        }
      }
    })
  })
  const previous = await client.verify(SAMPLE)
  const coldHeaders = headers
  const warm = await client.verify(SAMPLE, { previous })
  assert.equal(warm.reusedCopies, 2)
  assert.equal(reads, 4)
  assert.equal(policies, 2)
  assert.equal(spends, 2)
  assert.ok(coldHeaders > 0 && headers > coldHeaders)
  assert.equal((await client.verify(SAMPLE, { network: 'test' })).reusedCopies, 0)
  bad = true
  assert.equal(outcome(await client.verify(SAMPLE)), 'failed')
  client.clearCache()
  assert.equal((await client.verify(SAMPLE)).reusedCopies, 0)
})
test('entry limits, deadlines and caller cancellation apply even to injected sources', async () => {
  await assert.rejects(createVerifier({ connect: () => service, maxEntries: 2 }).verify(SAMPLE), /2-entry/)
  const client = createVerifier({ timeoutMs: 30, connect: () => ({ ...service, lookup: () => new Promise(() => {}) }) })
  await assert.rejects(client.verify(SAMPLE), /timed out/)
  const c = new AbortController()
  const run = client.verify(SAMPLE, { signal: c.signal })
  c.abort()
  await assert.rejects(run, /cancelled/)
})

import { policies, purposes } from '../src/policies'
import { productActions } from '../src/actions'
test('workflows never override failures and apply scope and freshness independently of protocol findings', async () => {
  const r = await run()
  const before = JSON.stringify(r)
  for (const name of purposes) {
    assert.equal(policies[name].evaluate(r, 'match').severity, 'review')
    assert.equal(policies[name].evaluate(r, 'mismatch').severity, 'failed')
  }
  assert.equal(JSON.stringify(r), before)
  r.issuer = 'Workshop'
  r.sample = false
  for (const id of ['schema', 'issuerAuthority']) r.report.checks.find(c => c.name === id)!.status = 'pass'
  r.subject = 'https://maker.example/01/09522156492290/10/LOT'
  assert.equal(policies.receiving.evaluate(r, 'match').severity, 'passed')
  assert.equal(policies.receiving.evaluate(r, 'match', true).severity, 'review')
  const old = { ...r, report: { ...r.report, checkedAt: '2000-01-01T00:00:00.000Z' } }
  assert.ok(policies.receiving.evaluate(old, 'match').missing.includes('freshEvidence'))
  assert.equal(policies.repair.evaluate(r, 'match').severity, 'review')
  assert.equal(policies.recycling.evaluate(r).severity, 'passed')
  assert.equal(policies.compliance.evaluate(r).severity, 'review')
  assert.equal(policies.receiving.evaluate({ ...r, issuerRevoked: true }, 'match').severity, 'failed')
})
test('support links use explicit destinations and never interpolate passport data', async () => {
  const r = await run()
  const config = {
    origins: ['https://maker.example'],
    links: [
      'https://maker.example/help',
      'https://maker.example.attacker.invalid',
      'https://user@maker.example',
      'http://maker.example',
      'javascript:alert(1)'
    ].map(url => ({ kind: 'repair' as const, url }))
  }
  assert.deepEqual(
    productActions(r, 'unchecked', config).map(x => x.url),
    ['https://maker.example/help']
  )
  assert.deepEqual(productActions(r, 'mismatch', config), [])
  assert.deepEqual(
    productActions(r, 'unchecked', {
      ...config,
      links: [{ kind: 'manual', url: config.links[0]!.url, gtin: '00000000000000' }]
    }),
    []
  )
})

import { inspectDelivery } from '../examples/receiving'
test('receiving holds a valid history for the wrong label, wrong order or unapproved issuer', async () => {
  const client = createVerifier({ connect: () => service })
  const delivery = {
    network: 'main' as const,
    scannedLink: SAMPLE,
    expectedSubject: SIGNED_SAMPLE,
    printedCode: '792B7797E3D8'
  }
  const mismatch = await inspectDelivery(client, { ...delivery, printedCode: '792B7797E3D9' })
  assert.equal(mismatch.history, 'passed')
  assert.equal(mismatch.comparison, 'mismatch')
  assert.equal(mismatch.next, 'hold')
  const correct = await inspectDelivery(client, delivery)
  assert.equal(correct.comparison, 'match')
  assert.equal(correct.next, 'hold')
  const other = await inspectDelivery(client, { ...delivery, expectedSubject: 'https://example.org/u/other' })
  assert.equal(other.ordered, false)
  assert.equal(other.next, 'hold')
})

import { checkProofOnline, compareProofLabel, fileRelation } from '../src/proofCheck'
import { productInformation } from '../src/productInfo'
import { createVerifier as proofClient } from '../src/client'
import { PublicationPending } from '../src/sources'
import { publication as publicationText } from '../src/evidence'
import { assess as proofAssessment } from '../src/assessment'

test('evidence can be paired to recognised labels offline and pinned to the same history online', async () => {
  const signal = new AbortController().signal
  const full = JSON.parse(readFileSync('docs/proofs/valid.json', 'utf8'))
  const earlier = JSON.parse(readFileSync('docs/proofs/earlier.json', 'utf8'))
  let calls = 0
  const client = proofClient({
    connect: network => {
      calls++
      assert.equal(network, 'main')
      return {
        ...service,
        lookup: async query => {
          assert.deepEqual(query, { passportId: SIGNED_SAMPLE })
          return hearth
        }
      }
    }
  })
  const file = await client.replay(earlier, signal)
  const latest = await client.replay(full, signal)
  assert.equal(compareProofLabel(file, SAMPLE), 'match')
  assert.equal(compareProofLabel(file, SIGNED_SAMPLE + 'X'), 'mismatch')
  assert.equal(compareProofLabel(file, SIGNED_SAMPLE.replace('dpp.bsvb.net', 'unknown.example')), 'mismatch')
  assert.equal(compareProofLabel(file, 'hello'), 'unknown')
  assert.equal(
    compareProofLabel(
      { ...file, subject: 'https://example.com/01/09522156492290' },
      'https://example.com/01/09522156492290'
    ),
    'limited'
  )
  assert.equal(fileRelation(file, latest), 'earlier')
  assert.equal(fileRelation(file, { ...latest, network: 'test' }), 'unknown')
  assert.equal(fileRelation(file, { ...latest, entries: latest.entries.slice().reverse() }), 'conflict')
  await assert.rejects(checkProofOnline(client, { ...full, report: {} }, signal), { code: 'INVALID_FILE' })
  assert.equal(calls, 0)
  const checked = await checkProofOnline(client, full, signal)
  assert.equal(checked.state, 'matches')
  assert.equal((await checkProofOnline(client, earlier, signal)).state, 'earlier')
  assert.equal(calls, 2)
  const altered = structuredClone(earlier)
  const tx = Transaction.fromBEEF(Array.from(Buffer.from(altered.records[0].beef, 'base64')))
  tx.merklePath!.blockHeight++
  altered.records[0].beef = Buffer.from(tx.toBEEF()).toString('base64')
  await assert.rejects(checkProofOnline(client, altered, signal), { code: 'HISTORY_MISMATCH' })
  const prefix = {
    outputs: earlier.records.map((r: any) => ({
      beef: Array.from(Buffer.from(r.beef, 'base64')),
      outputIndex: r.outputIndex
    }))
  }
  const stale = proofClient({ connect: () => ({ ...service, lookup: async () => prefix }) })
  await assert.rejects(checkProofOnline(stale, full, signal), { code: 'HISTORY_MISMATCH' })
  await assert.rejects(checkProofOnline(stale, earlier, signal, latest), { code: 'HISTORY_MISMATCH' })
  const missing = proofClient({ connect: () => ({ ...service, copy: async () => undefined }) })
  assert.equal((await checkProofOnline(missing, full, signal)).state, 'unknown')
  assert.equal(file.offline, true)
})

test('pending notices can only lower confidence and never mask failures or retirements', async () => {
  const publication = async () => ({ code: 'BLOCK_PROOF_PENDING' as const, lastPublishedVersion: 1 })
  const direct = (options: Partial<Connections>) =>
    verify(SIGNED_SAMPLE, 'main', new AbortController().signal, undefined, { ...service, publication, ...options })
  const r = await direct({})
  assert.equal(outcome(r), 'partial')
  assert.match(publicationText(r), /pending/)
  assert.equal(r.pending?.lastPublishedVersion, undefined)
  const first = r.entries[0]!
  const bound = await direct({
    publication: async () => ({ ...(await publication()), lastPublishedRecord: first.id + ':' + first.out })
  })
  assert.equal(bound.pending?.lastPublishedVersion, 1)
  assert.match(proofAssessment(r).title, /update is on the way/)
  assert.equal(outcome(await direct({ copy: async () => '00' })), 'failed')
  assert.equal(
    proofAssessment({ ...r, entries: r.entries.map(e => ({ ...e, op: 'RETIRE' })) }).title,
    'Passport retired'
  )
  await assert.rejects(direct({ lookup: async () => ({ outputs: [] }) }), PublicationPending)
  await assert.rejects(direct({ publication: async () => undefined, lookup: async () => ({ outputs: [] }) }), NotFound)
})

test('product information checks only meaningful public values and respects the selected profile', () => {
  const row = {
    entry: 'x',
    record: { beef: 'x', outputIndex: 0 },
    fields: { profile: 'tools', profile_version: 2, zero: 0, negative: false, empty: [{ a: '  ' }], nullable: null },
    ownerHash: 'digest'
  }
  const rules = {
    'tools@2': ['zero', 'negative', 'empty', 'nullable', 'missing'].map(k => ({ label: k, fields: [k] }))
  }
  const items = productInformation(row, rules)
  assert.deepEqual(
    items.map(i => i.status),
    ['Provided', 'Provided', 'Not listed', 'Not listed', 'Not listed', 'Restricted · fingerprint only']
  )
  assert.deepEqual(productInformation(undefined), [])
})
