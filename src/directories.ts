import { PublicKey, Signature } from '@bsv/sdk'
import type { Network } from './identity'
import { issuerFor } from './trust'

export interface DirectoryStore {
  getItem(key: string): Promise<string | null>
  setItem(key: string, value: string): Promise<unknown>
}
export type DirectoryPin = { id: string; url: string; signer: string; minimumVersion?: number }
type Snapshot = { records: unknown[]; version: number; expiresAt: string; cached: boolean }
export type TrustProvider = {
  id: string
  load(signal: AbortSignal, offline: boolean): Promise<Snapshot>
}
export type TrustSource = {
  id: string
  status: 'current' | 'cached' | 'unavailable'
  version?: number
  expiresAt?: string
}

export function signedDirectory(pin: DirectoryPin, store?: DirectoryStore): TrustProvider {
  const { id, url, signer, minimumVersion = 1 } = pin
  const destination = new URL(url)
  if (
    destination.protocol !== 'https:' ||
    destination.username ||
    destination.password ||
    destination.hash ||
    !/^[a-zA-Z0-9._-]{1,60}$/.test(id) ||
    !/^(02|03)[a-f0-9]{64}$/.test(signer) ||
    !Number.isSafeInteger(minimumVersion) ||
    minimumVersion < 1
  )
    throw Error('Invalid directory pin')
  const key = PublicKey.fromString(signer)
  const slot = 'passcheck.trust.' + id + '.' + signer
  const decode = (raw: string) => {
    if (raw.length > 512000) throw Error('Directory too large')
    const { payload, signature } = JSON.parse(raw)
    if (
      typeof payload !== 'string' ||
      typeof signature !== 'string' ||
      !/^(?:[a-f0-9]{2}){8,72}$/i.test(signature) ||
      !key.verify(payload, Signature.fromDER(signature, 'hex'), 'utf8')
    )
      throw Error('Invalid directory signature')
    const { format, source, records, version, issuedAt, expiresAt } = JSON.parse(payload)
    const start = Date.parse(issuedAt),
      end = Date.parse(expiresAt)
    if (
      format !== 'passcheck-directory-1' ||
      source !== id ||
      !Array.isArray(records) ||
      !Number.isSafeInteger(version) ||
      version < 1 ||
      new Date(start).toISOString() !== issuedAt ||
      new Date(end).toISOString() !== expiresAt ||
      start > Date.now() ||
      end <= start
    )
      throw Error('Invalid directory')
    // Validate every row before replacing the last signed snapshot.
    issuerFor('main', '', JSON.stringify(records), undefined, [])
    return { payload, records, version, expiresAt }
  }
  let memory: string | null = null
  let queue = Promise.resolve()
  async function read(signal: AbortSignal, offline: boolean): Promise<Snapshot> {
    const saved = memory ?? (await store?.getItem(slot))
    const previous = saved ? decode(saved) : undefined
    let raw: string | undefined
    if (!offline && !signal.aborted) {
      const controller = new AbortController()
      const abort = () => controller.abort()
      signal.addEventListener('abort', abort)
      const timer = setTimeout(abort, 5000)
      try {
        const response = await fetch(url, {
          signal: controller.signal,
          credentials: 'omit',
          redirect: 'error',
          cache: 'no-store'
        })
        if (response.ok) raw = await response.text()
      } catch {
        /* Offline fallback still requires a valid, unexpired signature. */
      } finally {
        clearTimeout(timer)
        signal.removeEventListener('abort', abort)
      }
    }
    const next = raw === undefined ? previous : decode(raw)
    if (
      signal.aborted ||
      !next ||
      next.version < minimumVersion ||
      Date.parse(next.expiresAt) <= Date.now() ||
      (previous &&
        (next.version < previous.version || (next.version === previous.version && next.payload !== previous.payload)))
    )
      throw Error('Directory unavailable or outdated')
    if (raw !== undefined && raw !== saved) {
      await store?.setItem(slot, raw)
      memory = raw
    }
    return { records: next.records, version: next.version, expiresAt: next.expiresAt, cached: raw === undefined }
  }
  return {
    id,
    load(signal, offline) {
      // Serialise reads so a slower request cannot replace a newer snapshot.
      const result = queue.then(() => read(signal, offline))
      queue = result.then(
        () => {},
        () => {}
      )
      return result
    }
  }
}
export function configuredDirectories(store?: DirectoryStore) {
  const pins: DirectoryPin[] = JSON.parse(process.env.EXPO_PUBLIC_TRUST_SOURCES || '[]')
  if (!Array.isArray(pins) || pins.length > 8 || new Set(pins.map(p => p.id)).size !== pins.length)
    throw Error('Invalid directory list')
  return pins.map(pin => signedDirectory(pin, store))
}
export async function resolveIssuer(
  network: Network,
  subject: string,
  genesis: string,
  providers: TrustProvider[],
  signal: AbortSignal,
  offline = false
) {
  const sources: TrustSource[] = []
  const rows: unknown[] = JSON.parse(process.env.EXPO_PUBLIC_ISSUER_DIRECTORY || '[]')
  if (!Array.isArray(rows)) throw Error('Invalid issuer directory')
  const snapshots = await Promise.allSettled(providers.map(async p => p.load(signal, offline)))
  for (const [i, snapshot] of snapshots.entries()) {
    const id = providers[i]!.id
    if (snapshot.status === 'rejected' || !(Date.parse(snapshot.value.expiresAt) > Date.now())) {
      sources.push({ id, status: 'unavailable' })
      continue
    }
    const { version, expiresAt, records, cached } = snapshot.value
    sources.push({ id, version, expiresAt, status: cached ? 'cached' : 'current' })
    rows.push(...records)
  }
  const issuer = issuerFor(network, subject, JSON.stringify(rows), genesis)
  return { sources, issuer: !issuer?.revoked && sources.some(s => s.status === 'unavailable') ? undefined : issuer }
}
