import type { Entry, Finding, Result } from './verify'
import { core, outcome, statusOf } from './verify'

export function journeyTitle(e: Entry) {
  switch (e.op) {
    case 'ISSUE':
      return 'Passport issued'
    case 'RETIRE':
      return 'Passport retired'
    case 'TRANSFER':
      return 'Passport transferred'
    default:
      return e.note || 'Record updated'
  }
}

export function referenceIndex(entries: Entry[], ref: string) {
  return entries.findIndex(e => ref === e.id || ref === e.id + ':' + e.out)
}

export const descriptions: Record<Finding, [string, string]> = {
  actorSignatures: [
    'Author signatures',
    'Each entry is checked against the public key it names. A matching signature cannot identify the person behind the key.'
  ],
  publisherSignatures: [
    'Publisher permission',
    'The phone checks the signed publisher policy against the network operator key, then checks each countersignature against the keys authorised at the recorded time.'
  ],
  linkage: [
    'History links',
    'Each update must follow the correct earlier entry, starting at issue. Control and transfer rules depend on the record version.'
  ],
  inclusion: [
    'Block inclusion',
    'A proof for each transaction is compared with the Merkle root in the public block header returned by WhatsOnChain.'
  ],
  copies: [
    'Transaction copies',
    'Passcheck compares the bytes supplied by the index with a second copy from WhatsOnChain. This extra check sits outside the standard report.'
  ],
  recordEncoding: ['Record format', 'The signed entries must use a supported record version and field layout.'],
  subjectBinding: [
    'Passport ID',
    'The signed identifier is compared with the requested ID or the single ID resolved for the requested GS1 key.'
  ],
  issuerAuthority: [
    'Issuer authority',
    'This needs an independent policy linking the signing key to an authorised issuer. A signature alone cannot establish this.'
  ],
  schema: [
    'Product data',
    'Checking the product fields requires a supported profile and version. A model name or specification is a statement from the record.'
  ],
  nativeAttestationSignature: [
    'Claim signatures',
    'Checks the signing keys of any separate lifecycle claims supplied as evidence.'
  ],
  anchorSignature: ['Anchor signatures', 'Checks who signed the publication record for a separate claim.'],
  anchorKeyDerivation: ['Anchor keys', 'Checks that publication keys follow the expected derivation.'],
  anchorDigestAndMetadataBinding: [
    'Claim fingerprints',
    'Compares each claim with its published fingerprint and metadata.'
  ],
  externalCredentialProof: ['Credential proof', 'Applies when an external digital credential is supplied.'],
  credentialTime: ['Credential dates', 'Checks the validity period of supplied credentials.'],
  credentialStatus: ['Credential status', 'Requires an authenticated, recent source for credential revocations.'],
  evidenceAvailability: [
    'Evidence availability',
    'Checks the supporting material referenced by the supplied evidence. Other records may exist.'
  ]
}
export const labels = { pass: 'Passed', fail: 'Failed', unknown: 'Not checked', 'not-applicable': 'Not applicable' }
export const titles = {
  passed: 'History checks passed',
  failed: 'Checks failed',
  partial: 'Checks incomplete',
  review: 'Review needed'
}
export function explanation(r: Result) {
  switch (outcome(r)) {
    case 'passed':
      return 'The supplied entries match this passport ID and agree with the public transaction copies.'
    case 'partial':
      return 'Some evidence could not be checked. Review the findings and try again later.'
    case 'failed':
      return 'One or more checks failed. Do not rely on this record until the discrepancy is explained.'
    case 'review':
      return 'A source reported a later spend or conflicting history. Ask the issuer for an up-to-date record.'
  }
}
export const freshness = {
  observed: 'No later spend was reported. Later changes are still possible.',
  unknown: 'The latest status is unknown. A more recent record may exist.',
  superseded: 'The last output was spent. A newer entry may exist.',
  conflicting: 'The sources disagree about the latest record.'
}
export const limit = 'These checks cannot establish physical authenticity, ownership or regulatory compliance.'
export function labelDifference(expected: string, entered: string) {
  const actual = Array.from(entered)
  const target = Array.from(expected)
  const position = target.findIndex((char, index) => char !== actual[index])
  if (position === -1 && actual.length === target.length) return
  if (position === -1) return 'Extra characters after position ' + target.length + '.'
  if (position === actual.length) return 'The printed serial you entered is shorter than the passport serial.'
  return 'First difference at character ' + (position + 1) + '.'
}

export function shareSummary(r: Result, saved: boolean) {
  const passed = core.filter(id => statusOf(r, id) === 'pass').length
  return [
    'Passcheck · ' + (r.sample ? 'Sample · ' : '') + r.name,
    (saved ? 'Saved check' : 'Checked') +
      ' · ' +
      r.report.checkedAt +
      ' · ' +
      (r.network === 'main' ? 'Mainnet' : 'Testnet'),
    '',
    titles[outcome(r)] + ' · ' + passed + ' of ' + core.length + ' passed',
    ...core.map(id => descriptions[id][0] + ' — ' + labels[statusOf(r, id)]),
    '',
    r.entries.length + (r.entries.length === 1 ? ' journey entry' : ' journey entries'),
    ...(r.entries.at(-1)?.op === 'RETIRE' ? ['Last recorded event · Passport retired'] : []),
    freshness[r.report.observations.latestState],
    'Issuer authority, product claims and physical authenticity remain unverified.'
  ].join('\n')
}
// Only called after verification has established continuity with the previous history.
export function recheckSummary(previous: Result, current: Result) {
  const added = current.entries.length - previous.entries.length
  const updates = [
    added ? added + (added === 1 ? ' new journey entry.' : ' new journey entries.') : 'No new journey entries.'
  ]
  const changes = [...core, 'subjectBinding', 'recordEncoding'] as const
  for (const id of changes) {
    const before = statusOf(previous, id),
      after = statusOf(current, id)
    if (before !== after)
      updates.push(
        descriptions[id][0] +
          ' changed from ' +
          labels[before].toLowerCase() +
          ' to ' +
          labels[after].toLowerCase() +
          '.'
      )
  }
  if (previous.report.observations.latestState !== current.report.observations.latestState)
    updates.push(freshness[current.report.observations.latestState])
  return updates.join(' ')
}
export function exportReport(r: Result, saved: boolean) {
  return {
    application: 'Passcheck',
    protocol: '@bsv/dpp-protocol 0.3.0-beta.14',
    network: r.network,
    view: saved ? 'saved' : 'live',
    checkedAt: r.report.checkedAt,
    requested: r.requested,
    subject: r.subject,
    productAsRecorded: r.name,
    sample: r.sample,
    index: r.source,
    publisherPolicyVersion: r.policyVersion,
    explorer: 'WhatsOnChain',
    historySummary: titles[outcome(r)],
    historyChecks: core.map(k => ({ check: descriptions[k][0], status: statusOf(r, k) })),
    limits: limit,
    journey: r.entries,
    reportedProductData: r.facts,
    evidenceReport: r.report
  }
}
