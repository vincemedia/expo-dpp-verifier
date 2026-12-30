import type { Version } from './evidence'

export type InformationProfiles = Record<string, { label: string; fields: string[] }[]>
const defaults: InformationProfiles = require('./product-information.json')
export function supplied(v: unknown, depth = 0): boolean {
  if (typeof v === 'string') return !!v.trim()
  if (typeof v === 'number') return Number.isFinite(v)
  if (typeof v === 'boolean') return true
  return !!v && typeof v === 'object' && depth < 6 && Object.values(v).some(x => supplied(x, depth + 1))
}
// This checklist describes disclosure only. It never grants authority or changes a decision.
export function productInformation(row: Version | undefined, profiles: InformationProfiles = defaults) {
  if (!row) return []
  const { fields, ownerHash } = row
  const version = fields.profile_version ?? fields.profileVersion
  const key =
    typeof fields.profile === 'string' && ['number', 'string'].includes(typeof version)
      ? fields.profile + '@' + version
      : '*'
  const rules = (Object.hasOwn(profiles, key) ? profiles[key] : profiles['*']) ?? []
  const info = rules.map(({ label, fields: keys }) => ({
    label,
    status: keys.some(k => Object.hasOwn(fields, k) && supplied(fields[k])) ? 'Provided' : 'Not listed'
  }))
  if (ownerHash) info.push({ label: 'Owner file', status: 'Restricted · fingerprint only' })
  return info
}
