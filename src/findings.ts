import { signerLevel, checkFields } from './claims'
import { currentEvidence, organisation, organisationGaps } from './organisation'
import type { RelatedReport } from './related'
import { productInformation } from './productInfo'
import { evidenceSummary, fieldEvidence, versions } from './evidence'
import { scopeOf } from './identity'
import type { Comparison } from './assessment'
import { guidance, policies, type Purpose } from './policies'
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
    'A digital signature helps show if someone changed an entry after it was signed. It can’t tell you who held the signing key.'
  ],
  publisherSignatures: [
    'Publisher permission',
    'Passcheck checks the network’s rules and the publisher’s signature to see if the publisher had permission to add each entry at the time.'
  ],
  linkage: [
    'History links',
    'Does each update point back to the right earlier entry? Passcheck follows the links back to the start of the passport.'
  ],
  inclusion: [
    'Block inclusion',
    'Passcheck looks for proof that each entry was recorded on the blockchain, a shared public record. It checks that proof against block records from WhatsOnChain and Chaintracks when available.'
  ],
  copies: [
    'Transaction copies',
    'Passcheck compares each record with a second copy from WhatsOnChain. Even a small difference matters.'
  ],
  recordEncoding: ['Record format', 'The signed entries must use a supported record version and field layout.'],
  subjectBinding: ['Passport ID', 'Does the signed passport match the ID or product and serial numbers you looked up?'],
  issuerAuthority: [
    'Issuer authority',
    'Did the company that issued the passport have the right to do so? A digital signature alone can’t answer that.'
  ],
  schema: [
    'Product data',
    'This checks whether the product details follow a known format. It can’t prove that the details are true.'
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
export const simpleNames = {
  actorSignatures: 'Digital signatures',
  publisherSignatures: 'Permission to publish',
  linkage: 'Order of updates',
  inclusion: 'Public record',
  copies: 'Matching copies'
}

// A required format or ID check can change the verdict even when all five history checks pass.
export function extraIssues(r: Result) {
  return r.report.checks.filter(
    check =>
      !core.some(id => id === check.name) &&
      (check.status === 'fail' ||
        ((check.name === 'recordEncoding' || check.name === 'subjectBinding') && check.status !== 'pass'))
  )
}
export const titles = {
  passed: 'History checks passed',
  failed: 'Checks failed',
  partial: 'Checks incomplete',
  review: 'Review needed'
}
export function explanation(r: Result) {
  switch (outcome(r)) {
    case 'passed':
      if (scopeOf(r.subject) !== 'item')
        return 'The history matches the public records we found. Check which products this passport covers.'
      return 'The history matches the public records we found. Now compare the serial number with the label.'
    case 'partial':
      if (r.pending) return 'Publication is still pending. The records shown may be incomplete.'
      return 'We couldn’t check everything. Try again later. An incomplete check doesn’t mean the item is fake.'
    case 'failed':
      return 'Something in the record didn’t match. Don’t rely on this passport. Ask the seller to explain the failed check.'
    case 'review':
      return 'This history may be out of date or public records disagree. Ask the seller for the latest passport.'
  }
}
export function recency(r: Result) {
  if (r.entries.at(-1)?.op === 'RETIRE') return 'Passport retired'
  if (r.pending && r.report.observations.latestState === 'observed') return 'Publication pending'
  return {
    observed: 'No newer entry found',
    unknown: 'Latest update unknown',
    superseded: 'Newer activity found',
    conflicting: 'Records disagree'
  }[r.report.observations.latestState]
}
export function differences(before: Result, after: Result) {
  const fields = (r: Result) =>
    new Map<string, string>([
      ['Product', r.name],
      ...r.facts,
      ...r.report.checks.map(c => [descriptions[c.name][0], labels[c.status]] as [string, string]),
      ['Matching copies', labels[statusOf(r, 'copies')]],
      ['Latest update', recency(r)]
    ])
  const a = fields(before),
    b = fields(after)
  return [...new Set([...a.keys(), ...b.keys()])]
    .filter(key => a.get(key) !== b.get(key))
    .map(key => ({ key, from: a.get(key) ?? '—', to: b.get(key) ?? '—' }))
}
export const freshness = {
  observed: 'We found no sign of a later update. New records can take time to appear.',
  unknown: 'We couldn’t tell if there’s a newer update.',
  superseded: 'We found activity after the last entry. A newer passport record may exist.',
  conflicting: 'The public records disagree about the latest update.'
}
export const limit = 'These checks can’t prove the item is genuine, who owns it or whether it meets legal standards.'
export function labelDifference(expected: string, entered: string) {
  const actual = Array.from(entered)
  const target = Array.from(expected)
  const position = target.findIndex((char, index) => char !== actual[index])
  if (position === -1 && actual.length === target.length) return
  if (position === -1) return 'Extra characters after position ' + target.length + '.'
  if (position === actual.length) return 'The code you entered is shorter than the passport code.'
  return 'First difference at character ' + (position + 1) + '.'
}

export function shareSummary(
  r: Result,
  saved: boolean,
  comparison: Comparison = 'unchecked',
  purpose: Purpose = 'purchase',
  related?: RelatedReport
) {
  const assessment = guidance(r, purpose, comparison, saved, related)
  const passed = core.filter(id => statusOf(r, id) === 'pass').length
  return [
    'Passcheck · ' + (r.sample ? 'Sample · ' : '') + r.name,
    (saved ? 'Saved check' : 'Checked') +
      ' · ' +
      r.report.checkedAt +
      ' · ' +
      (r.network === 'main' ? 'Mainnet' : 'Testnet'),
    '',
    'Checking for · ' + policies[purpose].label,
    'Passport scope · ' + scopeOf(r.subject),
    assessment.title + ' · ' + assessment.advice,
    ...(comparison === 'unchecked'
      ? []
      : [
          'User comparison · ' +
            (scopeOf(r.subject) === 'batch' ? 'Batch' : 'Serial') +
            (comparison === 'mismatch' ? ' numbers differ' : ' numbers match')
        ]),
    titles[outcome(r)] +
      (passed === core.length && outcome(r) !== 'passed' ? '' : ' · ' + passed + ' of ' + core.length + ' passed'),
    ...core.map(id => simpleNames[id] + ' — ' + labels[statusOf(r, id)]),
    ...(r.issuerRevoked ? ['Issuer signing key revoked in this verifier’s directory.'] : []),
    ...extraIssues(r).map(check => descriptions[check.name][0] + ' — ' + labels[check.status]),
    '',
    r.entries.length + (r.entries.length === 1 ? ' journey entry' : ' journey entries'),
    ...(r.entries.at(-1)?.op === 'RETIRE' ? ['Last recorded event · Passport retired'] : []),
    freshness[r.report.observations.latestState],
    ...(outcome(r) === 'passed' ? [] : [explanation(r)]),
    ...(statusOf(r, 'issuerAuthority') === 'pass' && r.issuer
      ? ['Verified issuer · ' + r.issuer, 'This doesn’t prove the item is genuine or the product details are true.']
      : [
          'This doesn’t prove the item is genuine, the product details are true or the company had the right to issue the passport.'
        ])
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
export function exportReport(
  r: Result,
  saved: boolean,
  purpose?: Purpose,
  comparison: Comparison = 'unchecked',
  related?: RelatedReport
) {
  const rows = versions(r)
  return {
    application: 'Passcheck',
    localGuidance: purpose ? { purpose, comparison, ...guidance(r, purpose, comparison, saved, related) } : undefined,
    signer: signerLevel(r, saved ? undefined : currentEvidence(r, related)),
    organisation: organisation.name,
    organisationGaps: organisationGaps(r, comparison === 'match', saved ? undefined : related),
    fieldChecks: checkFields(rows.at(-1), r.subject, organisation.profiles ?? {}),
    related: saved ? undefined : currentEvidence(r, related),
    protocol: '@bsv/dpp-protocol 0.3.0-beta.14',
    network: r.network,
    view: r.offline ? 'offline' : saved ? 'saved' : 'live',
    verificationScope: evidenceSummary(r),
    publicationNotice: r.pending,
    productInformation: productInformation(rows.at(-1)),
    publicFields: fieldEvidence(rows),
    checkedAt: r.report.checkedAt,
    requested: r.requested,
    subject: r.subject,
    scope: scopeOf(r.subject),
    productAsRecorded: r.name,
    sample: r.sample,
    index: r.offline ? undefined : r.source,
    policySource: r.policySource,
    publisherPolicyVersion: r.policyVersion,
    explorer: r.offline ? undefined : 'WhatsOnChain',
    headerSourcesByHeight: r.headers,
    reusedHistoricalCopies: r.reusedCopies,
    trustSources: r.trustSources,
    issuerKeyRevoked: r.issuerRevoked,
    verifiedIssuer: statusOf(r, 'issuerAuthority') === 'pass' ? r.issuer : undefined,
    historySummary: titles[outcome(r)],
    historyChecks: core.map(k => ({ check: descriptions[k][0], status: statusOf(r, k) })),
    limits: limit,
    journey: r.entries,
    reportedProductData: r.facts,
    evidenceReport: r.report
  }
}
