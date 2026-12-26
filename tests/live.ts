import assert from 'node:assert/strict'
import { SAMPLE, SIGNED_SAMPLE } from '../src/identity'
import { verify, outcome, core, statusOf } from '../src/verify'
async function main() {
  const r = await verify(process.argv[2] ?? SAMPLE, 'main', new AbortController().signal, console.log)
  console.log(
    r.subject,
    r.name,
    r.entries.map(e => [e.op, e.block, e.copy]),
    r.report.observations.latestState
  )
  console.table(r.report.checks.map(({ name, status, reasonCode }) => ({ name, status, reasonCode })))
  console.log(
    outcome(r),
    core.map(k => statusOf(r, k))
  )
  if (!process.argv[2]) {
    assert.equal(r.subject, SIGNED_SAMPLE)
    assert.equal(r.name, 'Hearth 10')
    assert.equal(r.entries.length, 3)
    assert.equal(outcome(r), 'passed')
  }
}
main().catch(e => {
  console.error(e)
  process.exitCode = 1
})
