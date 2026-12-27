import type { EvidencePolicy } from '@bsv/dpp-protocol'
import type { Network } from './identity'
const validators: Record<string, (value: unknown) => boolean> = require('./validators.js')

export const validateProduct: NonNullable<EvidencePolicy['payloadValidator']> = async ({
  profile,
  profileVersion,
  payloadPublic
}) => {
  const key = profile + '@' + profileVersion
  const validate = validators[key]
  if (!validate) return { status: 'unknown', reasonCode: 'schema-unavailable' }
  try {
    if (validate(JSON.parse(payloadPublic))) return { status: 'pass', detail: key }
  } catch {
    /* Invalid JSON cannot meet the declared profile. */
  }
  return { status: 'fail', reasonCode: 'schema-invalid' }
}

// Only a directory installed by the app distributor can grant authority.
// A passport, imported file or public index must never supply its own trust anchor.
const bundled: unknown[] = require('./issuer-directory.json')
export function issuerFor(
  network: Network,
  subject: string,
  directory = process.env.EXPO_PUBLIC_ISSUER_DIRECTORY,
  genesisKey?: string,
  installed: unknown[] = bundled
) {
  const extra = directory ? JSON.parse(directory) : []
  if (!Array.isArray(extra) || !Array.isArray(installed)) throw Error('Invalid issuer directory')
  const records = [...installed, ...extra]
  const invalid = () => {
    throw Error('Invalid issuer directory')
  }
  for (const r of records) {
    if (
      !r ||
      !['main', 'test'].includes(r.network) ||
      typeof r.key !== 'string' ||
      !/^(02|03)[a-f0-9]{64}$/.test(r.key)
    )
      invalid()
    if (r.revoked === true) {
      if (Object.keys(r).some(k => !['network', 'key', 'revoked'].includes(k))) invalid()
      continue
    }
    if (
      typeof r.name !== 'string' ||
      !r.name.trim() ||
      r.name.length > 120 ||
      /[\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(r.name)
    )
      invalid()
    const fields = 'subject' in r ? ['subject'] : ['origin', 'gtin']
    if (Object.keys(r).some(k => !['network', 'key', 'name', ...fields].includes(k))) invalid()
    if ('subject' in r) {
      if (typeof r.subject !== 'string' || !r.subject.trim()) invalid()
    } else if (
      typeof r.gtin !== 'string' ||
      !/^\d{14}$/.test(r.gtin) ||
      typeof r.origin !== 'string' ||
      !r.origin.startsWith('https://') ||
      new URL(r.origin).origin !== r.origin
    )
      invalid()
  }
  const scoped = records.filter(r => r.network === network)
  const revoked = new Set(scoped.filter(r => r.revoked).map(r => r.key))
  // An explicit denial also applies if the matching grant has been removed.
  if (genesisKey && revoked.has(genesisKey)) return { name: undefined, keys: [] as string[], revoked: true }
  const rows = scoped.filter(r => {
    if (r.revoked) return false
    if (r.subject) return r.subject === subject
    const base = r.origin + '/01/' + r.gtin + '/21/'
    return subject.startsWith(base) && /^(?!\.{1,2}$)[A-Za-z0-9._-]{1,20}$/.test(subject.slice(base.length))
  })
  if (!rows.length) return
  if (rows.some(r => r.name !== rows[0].name)) throw Error('Ambiguous issuer directory')
  return {
    name: String(rows[0].name),
    keys: rows.filter(r => !revoked.has(r.key)).map(r => String(r.key)),
    revoked: false
  }
}
