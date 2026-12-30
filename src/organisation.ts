import { checkFields, type Profiles } from './claims'
import { versions } from './evidence'
import { endpoint, type RelatedReport, type EvidenceService } from './related'
import type { Result } from './verify'
import { scopeOf } from './identity'

export type Organisation = {
  name?: string
  network?: 'main' | 'test'
  purpose?: string
  profiles?: Profiles
  evidence?: EvidenceService
  policy?: {
    requireProfile?: boolean
    requireGS1?: boolean
    requireCredentials?: string[]
    requireLabel?: boolean
    maxMinutes?: number
    itemOnly?: boolean
    bothHeaders?: boolean
  }
}
export function validateOrganisation(org: Organisation) {
  const invalid = () => {
    throw Error('Check organisation settings')
  }
  function keys(o: object, allowed: string[]) {
    if (!o || typeof o !== 'object' || Array.isArray(o) || Object.keys(o).some(k => !allowed.includes(k))) invalid()
  }
  keys(org, ['name', 'profiles', 'evidence', 'policy', 'network', 'purpose'])
  if (org.network !== undefined && org.network !== 'main' && org.network !== 'test') invalid()
  if (org.purpose !== undefined && (!org.purpose || typeof org.purpose !== 'string')) invalid()
  if (org.name !== undefined && (!org.name || typeof org.name !== 'string' || org.name.length > 80)) invalid()
  const { policy: p, evidence: s, profiles } = org
  if (profiles !== undefined) {
    if (!profiles || typeof profiles !== 'object' || Array.isArray(profiles)) invalid()
    for (const rules of Object.values(profiles)) {
      if (!Array.isArray(rules) || !rules.length || rules.length > 100) invalid()
      for (const rule of rules) {
        keys(rule, ['label', 'field', 'kind', 'optional', 'min', 'max', 'choices'])
        if (
          typeof rule.field !== 'string' ||
          !rule.field.trim() ||
          typeof rule.label !== 'string' ||
          !rule.label.trim() ||
          !['text', 'number', 'boolean', 'list', 'date', 'url', 'serial'].includes(rule.kind) ||
          (rule.optional !== undefined && typeof rule.optional !== 'boolean') ||
          [rule.min, rule.max].some(n => n !== undefined && (rule.kind !== 'number' || !Number.isFinite(n))) ||
          (rule.min ?? -Infinity) > (rule.max ?? Infinity) ||
          (rule.choices !== undefined &&
            (rule.kind !== 'text' || !Array.isArray(rule.choices) || !rule.choices.every(c => typeof c === 'string')))
        )
          invalid()
      }
    }
  }
  if (s !== undefined) {
    keys(s, ['resolver', 'verifier', 'bindings'])
    endpoint(s.verifier)
    endpoint(s.resolver)
    if (!Array.isArray(s.bindings)) invalid()
    for (const b of s.bindings) {
      keys(b, ['origin', 'network', 'key', 'gtin', 'did'])
      if (
        endpoint(b.origin).origin !== b.origin ||
        !['test', 'main'].includes(b.network) ||
        typeof b.gtin !== 'string' ||
        !/^\d{14}$/.test(b.gtin) ||
        !/^0[23][a-f0-9]{64}$/.test(b.key) ||
        !/^did:[a-z0-9]+:[^\s]+$/.test(b.did)
      )
        invalid()
    }
  }
  if (p !== undefined) {
    keys(p, [
      'requireProfile',
      'requireGS1',
      'requireCredentials',
      'requireLabel',
      'maxMinutes',
      'itemOnly',
      'bothHeaders'
    ])
    for (const [k, v] of Object.entries(p))
      if (!['maxMinutes', 'requireCredentials'].includes(k) && typeof v !== 'boolean') invalid()
    if (p.maxMinutes !== undefined && (!Number.isSafeInteger(p.maxMinutes) || p.maxMinutes < 1 || p.maxMinutes > 1440))
      invalid()
    if (
      p.requireCredentials !== undefined &&
      (!Array.isArray(p.requireCredentials) || p.requireCredentials.some(f => typeof f !== 'string' || !f.trim()))
    )
      invalid()
    if (p.requireProfile && (!profiles || !Object.keys(profiles).length)) invalid()
    if ((p.requireGS1 || p.requireCredentials?.length) && !s?.bindings.length) invalid()
  }
  return org
}
export const organisation = validateOrganisation(require('./organisation.json'))
export function currentEvidence(r: Result, related: RelatedReport | undefined, org = organisation, now = Date.now()) {
  const tip = r.entries.at(-1)
  if (
    !tip ||
    !related ||
    !org.evidence ||
    r.offline ||
    related.service !== endpoint(org.evidence.verifier).origin ||
    related.subject !== r.subject ||
    related.network !== r.network ||
    related.entry !== tip.id + ':' + tip.out ||
    !(related.checkedAt <= now && now - related.checkedAt < Math.min(5, org.policy?.maxMinutes ?? 5) * 60000) ||
    related.checks.some(c => c.expires !== undefined && c.expires <= now)
  )
    return
  return related
}
export function organisationGaps(
  r: Result,
  match: boolean,
  related?: RelatedReport,
  org = organisation,
  now = Date.now()
) {
  const p = org.policy
  if (!p) return []
  const gaps: string[] = []
  if (p.requireLabel && !match) gaps.push('Compare the printed number')
  if (p.itemOnly && scopeOf(r.subject) !== 'item') gaps.push('Ask for this item’s own passport')
  if (p.bothHeaders && r.entries.some(e => e.block == null || r.headers?.[e.block] !== 'both'))
    gaps.push('Confirm the record with both block sources')
  const age = now - Date.parse(r.report.checkedAt)
  if (p.maxMinutes && !(age >= 0 && age < p.maxMinutes * 60000)) gaps.push('Run a fresh check')
  if (p.requireProfile) {
    const fields = checkFields(versions(r).at(-1), r.subject, org.profiles ?? {})
    if (!fields.length) gaps.push('No matching product rules')
    for (const field of fields)
      if (field.state === 'invalid' || field.state === 'missing') gaps.push(field.label + ' · ' + field.message)
  }
  const checks = currentEvidence(r, related, org, now)?.checks ?? []
  const active = checks.filter(c => c.state === 'checked' && c.status === 'active')
  if (p.requireGS1 && !active.some(c => c.gs1)) gaps.push('Check the GS1 licence')
  for (const key of p.requireCredentials ?? [])
    if (!active.some(c => c.fields.includes(key))) gaps.push('Check the credential for ' + key)
  if ((p.requireGS1 || p.requireCredentials?.length) && checks.some(c => c.state !== 'checked'))
    gaps.push('Review the other credentials')
  return gaps
}
