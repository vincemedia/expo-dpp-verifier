import { fieldEvidence } from '../evidence'
import type { BranchReport } from './passport'
const reasons: Record<string, string> = {
  'private-receipt-missing': 'Recipient acceptance was not supplied',
  'linked-history-required': 'The linked history is missing',
  'missing-funding-parent': 'A funding transaction is missing',
  'missing-fee-terms': 'The approved fee terms are missing',
  'bad-acceptance': 'The recipient receipt is invalid',
  'missing-recovery-authority': 'The recovery authority is unknown',
  'unexpected-spend': 'The token was spent without an authorised successor'
}
export function eventName(state: BranchReport['history'][number]) {
  const reason = state.body.event?.changeReason
  const names: Record<string, string> = {
    ISSUE: 'Passport issued',
    TRANSFER: 'Controller changed',
    RETIRE: 'Passport retired',
    hold: 'Hold placed',
    release: 'Hold released',
    correction: 'Care instructions corrected',
    invalidation: 'Validity disputed',
    'invalidation-reversal': 'Finding reversed',
    recovery: 'Controller recovered',
    'profile:managed-exit': 'Custody ended'
  }
  return names[reason ?? state.body.op] ?? names[state.body.op] ?? 'Updated'
}
export function sections(r: BranchReport) {
  const gap = r.firstGap
  const groups: { title: string; rows: [string, string][] }[] = []
  function section(title: string) {
    const rows: [string, string][] = []
    groups.push({ title, rows })
    return (key: string, value: string | undefined) => {
      if (value) rows.push([key, value])
    }
  }
  const status = section('Restrictions')
  for (const id of r.holds) {
    const source = r.history.find(s => s.recordId === id)
    status('Hold placed', source?.body.timestamp.slice(0, 10))
    status(
      'Release requires',
      source?.body.event?.changeReason === 'invalidation-reversal'
        ? 'The issuer'
        : source?.body.actor === r.roles?.controller
          ? 'The current controller'
          : 'The controller who placed this hold'
    )
  }
  for (const id of r.findings) {
    status('Finding opened', r.history.find(s => s.recordId === id)?.body.timestamp.slice(0, 10))
    status('Reason', r.history.find(s => s.recordId === id)?.body.findingGrounds)
  }
  const journey = section('Product journey')
  for (const s of r.history) {
    journey(s.body.timestamp.slice(0, 10), eventName(s) + ' · ' + s.body.status)
    if (s.correction) journey('Care instructions', s.correction.before + ' → ' + s.correction.after)
  }
  const publicInfo = section('Public fields')
  if (r.history.length) {
    publicInfo('Scope', 'Values from the last accepted record. Signatures do not prove these statements are true.')
    for (const f of fieldEvidence(r.history.map(s => ({ entry: s.recordId, fields: JSON.parse(s.body.publicJSON) }))))
      publicInfo(f.label + ' · since v' + f.since, f.value)
  }
  const roles = section('Who’s involved')
  roles('Issuer', r.roles?.issuer)
  roles('Publisher', r.roles?.publisher)
  roles('Controller', r.roles?.controller)
  roles('Custodian', r.roles?.custodian)
  const authority = r.history
    .slice()
    .reverse()
    .find(s => s.body.recoveryAuthority)?.body.recoveryAuthority
  roles('Last recovery authority', authority)
  for (const key of new Set(r.history.filter(s => s.body.grantDigest).map(s => s.body.actor)))
    roles('Delegated editor', key)
  for (const o of r.observations)
    if (o.result === 'verified') roles(o.kind === 'inspection' ? 'Inspector' : 'Repairer', o.observer)
  const claims = section('Separate observations')
  for (const o of r.observations) {
    if (o.result !== 'verified')
      claims('Observation', o.result === 'unknown' ? 'Authority unconfirmed' : 'Verification failed')
    else claims(o.kind === 'repair' ? 'Repair' : 'Inspection', o.conclusion + ' · ' + o.note)
  }
  const proof = section('Evidence and limits')
  proof('Passport ID', r.passportId)
  proof('Subject', r.subject)
  proof('Asset', r.assetId)
  proof('Edition', r.edition + ' · General 2 · Testnet')
  r.holds.forEach((id, i) => {
    proof('Hold ' + (i + 1), id)
    proof('Release key', r.history.find(s => s.recordId === id)?.body.actor)
  })
  r.findings.forEach(id => proof('Open finding', id))
  proof('Continuity', r.continuity)
  if (gap) proof('First gap · record ' + gap.position, reasons[gap.reason] ?? gap.reason)
  if (r.refusal && r.refusal !== gap?.reason) proof('Stopped at record ' + r.checks.length, r.refusal)
  proof('Last fully verified record', r.lastVerified ?? 'None')
  proof('Last accepted public record', r.lastPublic ?? 'None')
  proof('Settlement and spendability', 'Unknown. No live network check.')
  proof('Control', 'Control of a token does not establish legal ownership.')
  const funding = section('Funding and fees')
  r.checks.forEach((step, i) => {
    const fee = step.funding
    if (fee)
      funding(
        'Record ' + (i + 1),
        fee.inputSatoshis + ' sat in · ' + fee.feeSatoshis + ' sat fee · ' + fee.changeSatoshis + ' sat change'
      )
  })
  const spends = section('Observed spends')
  for (const spend of r.observedSpends) spends(spend.outpoint, spend.transaction)
  return groups.filter(g => g.rows.length)
}

export function historySummary(r: BranchReport) {
  const count = r.history.length
  const gap = r.firstGap?.reason
  return (
    count +
    ' public record' +
    (count === 1 ? '' : 's') +
    ' · ' +
    ((gap && reasons[gap]) ||
      (r.continuity === 'verified'
        ? 'History checks passed'
        : r.continuity === 'broken'
          ? 'History check failed'
          : 'Missing evidence'))
  )
}
