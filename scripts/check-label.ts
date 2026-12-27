import { createVerifier, defaultPurpose, policies, scopeOf, outcome, statusOf } from '../packages/verifier-core'
async function main() {
  const [printed, expected, network] = process.argv.slice(2)
  if (!printed || !expected || (network !== 'main' && network !== 'test'))
    throw Error('Supply the printed URL, expected signed ID and main or test.')
  const r = await createVerifier().verify(printed, { network })
  if (r.subject !== expected) throw Error('The signed ID differs from your catalogue. Do not release this label.')
  const decision = policies[defaultPurpose()].evaluate(r)
  console.log({
    matchesCatalogue: true,
    scope: scopeOf(r.subject),
    network,
    entries: r.entries.length,
    history: outcome(r),
    issuer: statusOf(r, 'issuerAuthority'),
    schema: statusOf(r, 'schema'),
    latest: r.report.observations.latestState,
    decision: decision.title,
    missing: decision.missing
  })
  if (outcome(r) !== 'passed' || r.report.observations.latestState !== 'observed' || r.entries.at(-1)?.op === 'RETIRE')
    process.exitCode = 1
}
main().catch(e => {
  console.error(e.message)
  process.exitCode = 1
})
