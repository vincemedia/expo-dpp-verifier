import { isEnrolled } from './brc280/ids'
export type Network = 'main' | 'test'
export const SAMPLE_KEY = '01/09522156492290/21/792B7797E3D8'
export const SAMPLE = 'https://dpp.bsvblockchain.tech/passport/' + SAMPLE_KEY
export const SIGNED_SAMPLE = 'https://dpp.bsvb.net/' + SAMPLE_KEY
const resolvers = new Set(['dpp.bsvblockchain.tech', 'dpp.bsvb.net', 'dpp-proof.bsvb.net', 'id.gs1.org'])
export class InputError extends Error {}
export type EvidenceCode =
  | 'UNSUPPORTED_FORMAT'
  | 'INVALID_FILE'
  | 'PROOF_INCOMPLETE'
  | 'WRONG_PASSPORT'
  | 'INVALID_RECORD'
  | 'HISTORY_MISMATCH'
  | 'LIMIT_EXCEEDED'
  | 'CHECK_FAILED'
export class EvidenceError extends Error {
  constructor(
    message: string,
    readonly code: EvidenceCode = 'CHECK_FAILED'
  ) {
    super(message)
  }
}
export const maxLinkLength = 1024
export function photoPassport(codes: readonly { data: string }[]) {
  if (!codes.length) throw new InputError('No QR code found. Try a clearer photo with the code filling the frame.')
  if (codes.length !== 1)
    throw new InputError('More than one code found. Crop the photo to one product QR code and try again.')
  try {
    if (codes[0]!.data.startsWith('PCD1:') && codes[0]!.data.length <= 2200) return codes[0]!.data
    return parseInput(codes[0]!.data).requested
  } catch {
    throw new InputError('This QR code isn’t a supported passport link. No data was sent.')
  }
}
export type Identity = {
  requested: string
  exact?: string
  key?: string
  gtin?: string
  lot?: string
  serial?: string
  validDigit?: boolean
  discover: boolean
}

export function parseInput(text: string): Identity {
  const invalid = new InputError(
    'Enter a passport link from the product label. Copy the whole link, including the serial number if shown.'
  )
  const value = text.trim()
  if (
    !value ||
    value.length > maxLinkLength ||
    /[\s\\\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value) ||
    /(?:^|\/)(?:\.|%2e){1,2}(?:[/?#]|$)/i.test(value)
  )
    throw invalid
  const bare = /^\/?01\//.test(value)
  if (!bare && !/^https?:\/\//i.test(value)) throw invalid
  let url: URL
  try {
    url = new URL(bare ? 'https://id.gs1.org/' + value.replace(/^\//, '') : value)
  } catch {
    throw invalid
  }
  if (url.username || url.password || !url.hostname || url.pathname.length + url.origin.length > maxLinkLength)
    throw invalid
  if (url.protocol === 'https:' && isEnrolled(value)) return { requested: value, exact: value, discover: false }
  const own = resolvers.has(url.host) && url.protocol === 'https:'
  const path = url.pathname.replace(/\/$/, '')
  const requested = bare ? path.slice(1) : url.origin + path
  const idPath = own ? path.replace(/^\/passport\/01\//, '/01/') : path
  const exact = bare ? undefined : url.origin + idPath
  const match = /\/01\/(\d{14})(?:\/10\/([^/]+))?(?:\/21\/([^/]+))?$/.exec(idPath)
  if (bare && match?.[0] !== idPath) throw invalid
  if (!match) {
    if (!bare && /^\/(?:u|passport)\/[a-zA-Z0-9._~-]+$/.test(path) && !path.endsWith('/01'))
      return { requested, exact, discover: false }
    throw invalid
  }
  const gtin = match[1]!
  function qualifier(raw?: string) {
    if (!raw) return
    try {
      const value = decodeURIComponent(raw)
      if (value.trim() && value.length <= 80 && !/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(value))
        return value
    } catch {}
    throw invalid
  }
  const lot = qualifier(match[2])
  const serial = qualifier(match[3])
  // Only the existing item key has a supported cross-resolver lookup.
  const discover = !!serial && !lot && (bare || (own && idPath === match[0]))
  const validDigit = [...gtin].reduce((sum, d, i) => sum + Number(d) * (i % 2 === 0 ? 3 : 1), 0) % 10 === 0
  return {
    requested,
    exact: bare && !discover ? requested : exact,
    lot,
    key: match[0].slice(1),
    serial,
    gtin,
    validDigit,
    discover
  }
}

export function bindSubject(input: Identity, subjects: string[], byKey: boolean) {
  const unique = [...new Set(subjects)]
  if (unique.length !== 1)
    throw new EvidenceError(
      'More than one passport matches. Ask the maker for the exact passport ID, then enter it under Advanced options.'
    )
  const subject = unique[0]!
  if (!byKey && input.exact === subject) return subject
  if (byKey && input.discover && input.key) {
    let resolved: Identity | undefined
    try {
      resolved = parseInput(subject)
    } catch {}
    if (resolved?.exact === subject && resolved.key === input.key && new URL(subject).pathname === '/' + input.key) {
      if (!resolved.discover)
        throw new EvidenceError(
          'The passport uses a different website address. Ask the maker for the exact passport ID and use Advanced options.'
        )
      return subject
    }
  }
  throw new EvidenceError(
    'The returned passport does not match the requested passport. Check the label.',
    'WRONG_PASSPORT'
  )
}

// An explicit manual mode handles opaque IDs without submitting arbitrary QR text.
export function exactInput(value: string): Identity {
  const id = value.trim()
  if (
    !id ||
    id.length > 512 ||
    /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(id) ||
    new TextEncoder().encode(id).length > 512
  )
    throw new InputError('Enter the exact public passport ID, up to 512 bytes.')
  if (/^https?:/i.test(id)) {
    const invalid = new InputError('Enter a public passport URL without a username or password.')
    let url: URL
    try {
      url = new URL(id)
    } catch {
      throw invalid
    }
    if (url.username || url.password) throw invalid
  }
  return { requested: id, exact: id, discover: false }
}
export function identify(value: string): Identity {
  try {
    return parseInput(value)
  } catch {
    return exactInput(value)
  }
}

export function scopeOf(subject: string) {
  const { serial, lot, gtin } = identify(subject)
  return serial ? 'item' : lot ? 'batch' : gtin ? 'model' : 'unspecified'
}
