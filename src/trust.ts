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
export function issuerFor(network: Network, subject: string, directory = process.env.EXPO_PUBLIC_ISSUER_DIRECTORY) {
  if (!directory) return
  const records = JSON.parse(directory)
  if (
    !Array.isArray(records) ||
    !records.every(
      r =>
        r &&
        (r.network === 'main' || r.network === 'test') &&
        typeof r.subject === 'string' &&
        typeof r.name === 'string' &&
        r.name.trim() &&
        typeof r.key === 'string' &&
        /^(02|03)[a-f0-9]{64}$/.test(r.key)
    )
  )
    throw Error('Invalid issuer directory')
  const rows = records.filter(r => r.network === network && r.subject === subject)
  if (!rows.length) return
  if (rows.some(r => r.name !== rows[0].name)) throw Error('Ambiguous issuer directory')
  return { name: String(rows[0].name), keys: rows.map(r => String(r.key)) }
}
