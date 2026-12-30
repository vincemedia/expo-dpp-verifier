// External evidence is a separate, opt-in observation. A resolver cannot choose
// the verifier, add an approved issuer, or change any BSV protocol finding.
import { identify, type Network } from './identity'
import { outcome, statusOf, type Result } from './verify'
import { versions } from './evidence'

type Obj = Record<string, unknown>
const object = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)
export type Binding = { network: Network; origin: string; gtin: string; key: string; did: string }
export type EvidenceService = { resolver: string; verifier: string; bindings: Binding[] }
export type RelatedLink = { rel: string; href: string; type: string }
export type RelatedCheck = {
  rel: string
  id?: string
  issuer?: string
  state:
    | 'checked'
    | 'unsupported'
    | 'wrongItem'
    | 'invalid'
    | 'unavailable'
    | 'expired'
    | 'statusFailed'
    | 'noStatus'
    | 'unbound'
  status: 'active' | 'failed' | 'unknown'
  gs1: boolean
  domain?: string
  fields: string[]
  expires?: number
}
export type RelatedReport = {
  network: Network
  subject: string
  entry: string
  checkedAt: number
  service: string
  checks: RelatedCheck[]
}
export const relatedWords = {
  checked: 'Checks passed',
  unsupported: 'This type isn’t supported yet',
  wrongItem: 'For a different product',
  invalid: 'Couldn’t verify this credential',
  unavailable: 'Couldn’t reach the service',
  expired: 'Outside its valid dates',
  statusFailed: 'Cancelled, paused or status check failed',
  noStatus: 'Current status unknown',
  unbound: 'Signer isn’t linked to this passport'
}
export function endpoint(value: string) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search || url.href.length > 1024)
    throw Error('Use an HTTPS service URL without credentials, query or fragment.')
  return url
}
export function discover(data: unknown, subject: string, resolver: string) {
  if (!object(data) || !Array.isArray(data.linkset) || data.linkset.length > 32) throw Error('Invalid link set')
  const links: RelatedLink[] = []
  const seen = new Set<string>()
  for (const group of data.linkset) {
    if (!object(group) || group.anchor !== subject) continue
    for (const [rel, items] of Object.entries(group)) {
      if (!Array.isArray(items)) continue
      for (const target of items) {
        if (!object(target) || typeof target.href !== 'string' || seen.has(target.href)) continue
        const type = typeof target.type === 'string' ? target.type.split(';')[0]!.toLowerCase() : ''
        const relation =
          rel
            .split(/[\/:#]/)
            .at(-1)
            ?.toLowerCase() ?? ''
        if (
          !['dpp', 'dcc', 'dte', 'dfr', 'gs1'].includes(relation) &&
          !['application/vc+ld+json', 'application/vc+jwt'].includes(type)
        )
          continue
        try {
          const url = endpoint(target.href)
          if (url.origin !== endpoint(resolver).origin) continue
          seen.add(target.href)
          links.push({ rel: relation.slice(0, 40), href: url.href, type })
          if (links.length === 8) return links
        } catch {
          continue
        }
      }
    }
  }
  return links
}

const empty = (rel: string, state: RelatedCheck['state']): RelatedCheck => ({
  rel,
  state,
  status: 'unknown',
  gs1: false,
  fields: []
})
function identifier(value: unknown) {
  return typeof value === 'string' ? value : object(value) && typeof value.id === 'string' ? value.id : undefined
}
function verifiedChain(v: unknown, depth = 0): boolean {
  return (
    depth < 12 &&
    object(v) &&
    v.verified === true &&
    Array.isArray(v.errors) &&
    !v.errors.length &&
    (v.resolvedCredential == null || verifiedChain(v.resolvedCredential, depth + 1))
  )
}
function format(vc: Obj) {
  const types = Array.isArray(vc.type) ? vc.type : []
  return types.includes('ProductDataCredential') || types.includes('KeyCredential')
}
function date(value: unknown, fallback: number) {
  return value === undefined
    ? fallback
    : typeof value === 'string' && /^\d{4}-\d\d-\d\dT.*(Z|[+-]\d\d:\d\d)$/.test(value)
      ? Date.parse(value)
      : NaN
}
// Only JSON-LD credentials with one explicit subject are supported. Never
// treat an ACTOR signature as authority over every later event in a passport.
export function interpretCredential(
  r: Result,
  service: EvidenceService,
  rel: string,
  vc: unknown,
  response: unknown,
  now = Date.now()
): RelatedCheck {
  const check = empty(rel, 'invalid')
  if (
    !object(vc) ||
    !object(vc.credentialSubject) ||
    !Array.isArray(vc.type) ||
    !vc.type.includes('VerifiableCredential')
  )
    return { ...check, state: 'unsupported' }
  const subject = vc.credentialSubject
  const issuer = identifier(vc.issuer)
  const id = identifier(vc)
  const gs1 = format(vc)
  const product = identify(r.subject)
  const gtin = product.gtin
  if (
    !issuer ||
    !id ||
    id.length > 1024 ||
    issuer.length > 512 ||
    !vc.proof ||
    /[\s\u0000-\u001f\u202a-\u202e\u2066-\u2069]/.test(issuer + id)
  )
    return check
  check.id = id
  check.issuer = issuer
  const model = gtin && product.validDigit === true ? 'https://id.gs1.org/01/' + gtin : undefined
  if (subject.id !== r.subject && !(gs1 && model && subject.id === model)) return { ...check, state: 'wrongItem' }
  if (gs1 && (!model || !(subject.id === model || subject.id === r.subject))) return check
  const start = Math.max(date(vc.validFrom, -Infinity), date(vc.issuanceDate, -Infinity))
  const end = Math.min(date(vc.validUntil, Infinity), date(vc.expirationDate, Infinity))
  if (!(start <= now && now < end)) return { ...check, state: 'expired' }
  if (Number.isFinite(end)) check.expires = end
  const result = Array.isArray(response) && response.length === 1 ? response[0] : undefined
  if (!object(result)) return check
  const status = object(result.statusResult) ? result.statusResult : undefined
  if (status?.verified === false) return { ...check, state: 'statusFailed', status: 'failed' }
  if (
    result.verified !== true ||
    !Array.isArray(result.results) ||
    !result.results.length ||
    !result.results.every(v => object(v) && v.verified === true)
  )
    return check
  if (
    gs1 &&
    (!verifiedChain(result.gs1Result) ||
      !object(result.gs1Result) ||
      result.gs1Result.credentialId !== id ||
      !['ProductDataCredential', 'KeyCredential'].includes(String(result.gs1Result.credentialName)) ||
      !vc.type.includes(result.gs1Result.credentialName))
  )
    return check
  const entry = r.entries[0]
  if (
    !entry ||
    !gtin ||
    product.validDigit !== true ||
    outcome(r) === 'failed' ||
    r.issuerRevoked ||
    statusOf(r, 'actorSignatures') !== 'pass' ||
    statusOf(r, 'subjectBinding') !== 'pass' ||
    !service.bindings.some(
      b =>
        b.network === r.network &&
        b.gtin === gtin &&
        b.did === issuer &&
        b.key === entry.actor &&
        r.subject.startsWith(b.origin + '/01/' + gtin + '/')
    )
  )
    return { ...check, state: 'unbound' }
  if (
    !object(vc.credentialStatus) ||
    typeof vc.credentialStatus.type !== 'string' ||
    (vc.credentialStatus.type !== 'RevocationList2020Status' && vc.credentialStatus.statusPurpose !== 'revocation') ||
    !['BitstringStatusListEntry', 'StatusList2021Entry', 'RevocationList2020Status'].includes(
      String(vc.credentialStatus.type)
    ) ||
    status?.verified !== true
  )
    return { ...check, state: 'noStatus' }
  const fields: string[] = []
  if (subject.id === r.subject) {
    const row = versions(r).at(-1)
    if (row)
      for (const [field, value] of Object.entries(subject)) {
        if (
          !['id', 'type', '@context'].includes(field) &&
          ['number', 'string', 'boolean'].includes(typeof value) &&
          Object.hasOwn(row.fields, field) &&
          row.fields[field] === value
        )
          fields.push(field)
      }
  }
  const domain = /^did:web:([a-z0-9.-]+)$/.exec(issuer)?.[1]
  return { ...check, gs1, domain, fields, state: 'checked', status: 'active' }
}

async function request(url: URL, signal: AbortSignal, body?: unknown) {
  const response = await fetch(url.href, {
    signal,
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
    headers: body
      ? { 'Content-Type': 'application/json' }
      : { Accept: 'application/linkset+json, application/vc+ld+json, application/json' },
    ...(body !== undefined && { method: 'POST', body: JSON.stringify([body]) })
  })
  if (!response.ok || response.redirected || Number(response.headers.get('content-length')) > 512000)
    throw Error('Service unavailable')
  const raw = await response.text()
  if (raw.length > 512000) throw Error('Response too large')
  return JSON.parse(raw) as unknown
}
export async function checkRelated(r: Result, service: EvidenceService, signal: AbortSignal): Promise<RelatedReport> {
  const entry = r.entries.at(-1)
  if (!entry || r.offline || outcome(r) === 'failed' || signal.aborted) throw Error('Run a new online check first.')
  const resolver = endpoint(service.resolver),
    verifier = endpoint(service.verifier)
  resolver.searchParams.set('subject', r.subject)
  resolver.searchParams.set('network', r.network)
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort)
  const timer = setTimeout(abort, 15000)
  try {
    const links = discover(await request(resolver, controller.signal), r.subject, service.resolver)
    const checks: RelatedCheck[] = []
    for (const link of links) {
      if (controller.signal.aborted) throw Error('Cancelled')
      if (!['application/vc+ld+json', 'application/json', ''].includes(link.type)) {
        checks.push(empty(link.rel, 'unsupported'))
        continue
      }
      try {
        const vc = await request(endpoint(link.href), controller.signal)
        if (
          !object(vc) ||
          !Array.isArray(vc.type) ||
          !vc.type.includes('VerifiableCredential') ||
          !object(vc.credentialSubject)
        ) {
          checks.push(empty(link.rel, 'unsupported'))
          continue
        }
        const api = new URL(verifier.href)
        if (format(vc)) api.pathname = api.pathname.replace(/\/$/, '') + '/gs1'
        const reply = await request(api, controller.signal, vc)
        checks.push(interpretCredential(r, service, link.rel, vc, reply))
      } catch {
        checks.push(empty(link.rel, 'unavailable'))
      }
    }
    if (controller.signal.aborted) throw Error('Cancelled')
    return {
      network: r.network,
      subject: r.subject,
      entry: entry.id + ':' + entry.out,
      service: verifier.origin,
      checkedAt: Date.now(),
      checks
    }
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}
