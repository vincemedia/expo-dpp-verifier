import { fieldEvidence, versionChanges, type Version } from './evidence'
import { identify } from './identity'
import { outcome, statusOf, type Result } from './verify'
import { supplied } from './productInfo'

export type FieldRule = {
  field: string
  label: string
  kind: 'text' | 'number' | 'boolean' | 'list' | 'date' | 'url' | 'serial'
  optional?: boolean
  min?: number
  max?: number
  choices?: string[]
}
export type Profiles = Record<string, FieldRule[]>
export function profileKey(row: Version) {
  const { profile, profileVersion, profile_version } = row.fields
  const version = profile_version ?? profileVersion
  return typeof profile === 'string' && (typeof version === 'string' || typeof version === 'number')
    ? profile + '@' + version
    : '*'
}
function valid(value: unknown, rule: FieldRule, subject: string) {
  switch (rule.kind) {
    case 'serial':
      return typeof value === 'string' && identify(subject).serial === value
    case 'list':
      return Array.isArray(value) && value.length > 0 && value.every(v => supplied(v))
    case 'number':
      return (
        typeof value === 'number' &&
        Number.isFinite(value) &&
        value >= (rule.min ?? -Infinity) &&
        value <= (rule.max ?? Infinity)
      )
    case 'boolean':
      return typeof value === 'boolean'
    case 'text':
      return typeof value === 'string' && (!rule.choices || rule.choices.includes(value))
    case 'date':
      return (
        typeof value === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(value) &&
        Number.isFinite(Date.parse(value)) &&
        new Date(value).toISOString().slice(0, 10) === value
      )
    case 'url':
      try {
        if (typeof value !== 'string') return false
        const url = new URL(value)
        return url.protocol === 'https:' && !url.username && !url.password
      } catch {
        return false
      }
    default:
      return false
  }
}
export function checkFields(row: Version | undefined, subject: string, profiles: Profiles) {
  const key = row ? profileKey(row) : '*'
  const rules = (Object.hasOwn(profiles, key) ? profiles[key] : profiles['*']) ?? []
  return rules.map(rule => {
    const value = row && Object.hasOwn(row.fields, rule.field) ? row.fields[rule.field] : undefined
    const state = !supplied(value)
      ? rule.optional
        ? 'optional'
        : 'missing'
      : valid(value, rule, subject)
        ? 'valid'
        : 'invalid'
    const message = {
      optional: 'Optional',
      missing: 'Missing',
      valid: 'Format OK',
      invalid: rule.kind === 'serial' ? 'Serial differs' : 'Wrong format'
    }[state]
    return { field: rule.field, label: rule.label, state, message }
  })
}

export function signerLevel(r: Result, evidence?: import('./related').RelatedReport) {
  if (r.issuerRevoked) return 'Signing key cancelled'
  if (statusOf(r, 'issuerAuthority') === 'fail') return 'Issuer check failed'
  if (outcome(r) === 'failed' || statusOf(r, 'actorSignatures') !== 'pass') return 'Signer not confirmed'
  if (r.issuer && statusOf(r, 'issuerAuthority') === 'pass') return 'Approved issuer'
  const tip = r.entries.at(-1)
  if (
    !r.offline &&
    tip &&
    evidence?.subject === r.subject &&
    evidence.network === r.network &&
    evidence.entry === tip.id + ':' + tip.out &&
    evidence.checkedAt <= Date.now() &&
    Date.now() - evidence.checkedAt < 300000 &&
    evidence.checks.some(
      c => c.domain && c.state === 'checked' && c.status === 'active' && (!c.expires || c.expires > Date.now())
    )
  )
    return 'Linked to a signing domain · issuer not approved'
  return 'Signed · issuer unknown'
}
export function claims(r: Result, rows: Version[], index = rows.length - 1) {
  return fieldEvidence(rows, index).map(field => {
    const entry = r.entries[field.since - 1]!
    return {
      ...field,
      actor: entry.actor,
      time: entry.time,
      copy: entry.copy,
      signed:
        outcome(r) !== 'failed' &&
        statusOf(r, 'actorSignatures') === 'pass' &&
        statusOf(r, 'subjectBinding') === 'pass' &&
        statusOf(r, 'linkage') === 'pass'
    }
  })
}
export function snapshot(rows: Version[], index: number) {
  const row = rows[index]
  if (!row) return
  const before = rows[index - 1]
  const changes = before ? versionChanges(before, row) : []
  return { changes, fields: fieldEvidence(rows, index) }
}
