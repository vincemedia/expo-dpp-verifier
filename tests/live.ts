import assert from 'node:assert/strict'
import test from 'node:test'
import { SAMPLE, SIGNED_SAMPLE } from '../src/identity'
import { verify, outcome, core, statusOf } from '../src/verify'

test('live mainnet passport verification', async t => {
  const r = await verify(process.argv[2] ?? SAMPLE, 'main', new AbortController().signal)
  // Limit diagnostics to check names and outcomes. Public identifiers can still reveal scan history.
  t.diagnostic(`${r.entries.length} entries, latest state ${r.report.observations.latestState}`)
  for (const { name, status } of r.report.checks) t.diagnostic(name + ' ' + status)
  t.diagnostic('copies ' + statusOf(r, 'copies'))
  t.diagnostic('overall ' + outcome(r))
  if (!process.argv[2]) {
    assert.equal(r.subject, SIGNED_SAMPLE)
    assert.equal(r.name, 'Hearth 10')
    assert.equal(r.entries.length, 3)
    assert.ok(core.every(k => statusOf(r, k) === 'pass'))
    assert.equal(outcome(r), 'passed')
  }
})
