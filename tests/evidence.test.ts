import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { outcome, replayEvidence, type EvidenceBundle } from '../src/verify'
import { SIGNED_SAMPLE } from '../src/identity'
import {
  publication,
  ownerFileMatch,
  fieldEvidence,
  versionChanges,
  versions,
  versionProof,
  replayVersion,
  evidenceSummary
} from '../src/evidence'
import { runExperiment } from '../src/brc280/demo'
import { exportReport } from '../src/findings'
const fixture = (name: string) => JSON.parse(readFileSync('tests/fixtures/' + name + '.json', 'utf8'))
const bundle: EvidenceBundle = {
  network: 'main',
  format: 'passcheck-1',
  subject: SIGNED_SAMPLE,
  policy: fixture('policy'),
  records: fixture('hearth').outputs.map((o: { beef: number[]; outputIndex: number }) => ({
    beef: Buffer.from(o.beef).toString('base64'),
    outputIndex: o.outputIndex
  }))
}
const signal = new AbortController().signal
test('Version export is ordered by signed lineage, with offline replay bound to the exact outpoint', async () => {
  const r = await replayEvidence({ ...bundle, records: bundle.records.slice().reverse() }, signal)
  const rows = versions(r)
  assert.equal(rows.length, 3)
  for (let i = 0; i < rows.length; i++) {
    const earlier = await replayVersion(r, i, signal)
    assert.equal(earlier.entries.length, i + 1)
    assert.equal(earlier.entries.at(-1)?.id, r.entries[i]?.id)
    assert.equal(earlier.offline, true)
    assert.equal(publication(earlier), 'Offline · publication not checked')
  }
  const fields = fieldEvidence(rows)
  const name = fields.find(x => x.field === 'modelName')!
  assert.equal(name.value, 'Hearth 10')
  assert.equal(name.since, 1)
  assert.equal(name.source, rows[0]!.entry)
  assert.ok(rows.at(-1)?.ownerHash)
  assert.equal(ownerFileMatch(r, 2, new Uint8Array([0, 1])), false)
  assert.throws(() => ownerFileMatch(r, 2, new Uint8Array()))
  assert.equal(exportReport(r, false).view, 'offline')
  assert.equal(exportReport(r, false).publicFields.length, fields.length)
  assert.throws(() => versionProof(r, -1))
  assert.throws(() => versionProof(r, 3))
  assert.throws(() => versionProof({ ...r, subject: r.subject + '-changed' }, 0))
  assert.throws(() =>
    versionProof(
      {
        ...r,
        entries: r.entries
          .slice()
          .reverse()
          .map(e => ({ ...e, out: 1000 }))
      },
      1
    )
  )
  assert.deepEqual(versions({ ...r, bundle: undefined }), [])
  assert.match(
    evidenceSummary({ ...r, report: { ...r.report, checks: r.report.checks.map(c => ({ ...c, status: 'fail' })) } })
      .publicData,
    /failed/
  )
})
test('Changed, added and removed public values are compared before any display truncation', () => {
  const v = { entry: 'a', fields: { a: 'x'.repeat(600), b: false }, record: bundle.records[0]! }
  const u = { ...v, entry: 'b', fields: { a: 'x'.repeat(599) + 'z', c: 0 } }
  assert.deepEqual(
    versionChanges(v, u).map(d => d.field),
    ['a', 'b', 'c']
  )
  assert.equal(fieldEvidence([v, u])[0]?.since, 2)
})
test('Bicycle demo really detects a changed signed field and a truncated inventory, without mutating the proof', () => {
  assert.match(runExperiment(0), /Change detected/)
  assert.match(runExperiment(1), /Missing record/)
  assert.match(runExperiment(0), /Change detected/)
  assert.throws(() => runExperiment(2))
})

test('published files replay with their documented results and reject unknown fields at every level', async () => {
  const read = (name: string) => JSON.parse(readFileSync('docs/proofs/' + name, 'utf8'))
  for (const [file, expected] of Object.entries(read('expected.json')) as [string, any][]) {
    const check = replayEvidence(read(file), signal)
    if (expected.code) await assert.rejects(check, { code: expected.code })
    else {
      const r = await check
      assert.equal(r.entries.length, expected.versions)
      assert.equal(r.report.checks.find(c => c.name === 'actorSignatures')?.status, expected.actorSignatures)
      assert.equal(
        r.entries.every(e => !e.blockTime),
        true
      )
      assert.equal(outcome(r), expected.offline)
    }
  }
  for (const target of ['envelope', 'record', 'policy', 'scope', 'publisher', 'authorisation']) {
    const b = read('valid.json')
    const p = b.policy[0]
    const obj = {
      envelope: b,
      record: b.records[0],
      policy: p,
      scope: p.scope,
      publisher: p.publishers[0],
      authorisation: p.authorisation
    }[target]
    obj.verified = true
    await assert.rejects(replayEvidence(b, signal), { code: 'INVALID_FILE' })
  }
})
