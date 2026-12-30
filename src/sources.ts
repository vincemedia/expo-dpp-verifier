import type { ChainTracker } from '@bsv/sdk'
import type { LatestStateObserver, PublisherPolicy } from '@bsv/dpp-protocol'
import { EvidenceError, type Network } from './identity'

// Public trust anchors from bsv-blockchain/dpp docs/deployment.md at 515820c.
export const sources = {
  main: {
    index: 'https://dpp-overlay.bsvb.net',
    operators: { 'BSV Blockchain Mainnet': '022b577299011ad5e0b25600a83bc72839474a05fef6a09da8949cc7e6b84192e7' }
  },
  test: {
    index: 'https://dpp-overlay-testnet.bsvb.net',
    operators: { 'BSV Blockchain': '027c509b2252910db65734fddecb54387f2e89e33e0ed8f13248cfd0f58643209e' }
  }
}
const hexId = /^[a-f0-9]{64}$/i
export function transactionUrl(network: Network, id: string) {
  if (!hexId.test(id)) return
  const host = network === 'main' ? 'whatsonchain.com' : network === 'test' ? 'test.whatsonchain.com' : undefined
  if (host) return 'https://' + host + '/tx/' + id.toLowerCase()
}
export class SourceError extends Error {}
export class NotFound extends Error {}
export class PublicationPending extends Error {}
export type Pending = {
  code: 'PUBLICATION_PENDING' | 'BLOCK_PROOF_PENDING'
  lastPublishedVersion?: number
  lastPublishedRecord?: string
}
export function studioOrigin(subject: string, origin = process.env.EXPO_PUBLIC_STUDIO_ORIGIN) {
  if (!origin || !origin.startsWith('https://') || !subject.startsWith(origin + '/')) return
  const url = new URL(subject)
  if (
    url.origin === origin &&
    subject === origin + url.pathname &&
    /^\/01\/\d{14}\/21\/[A-Za-z0-9._-]{1,20}$/.test(url.pathname)
  )
    return origin
}
export function cancelled(signal: AbortSignal) {
  if (signal.aborted) throw new SourceError('Check cancelled.')
}
async function read(url: string, signal: AbortSignal, body?: string, timeout = 12000) {
  cancelled(signal)
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort)
  const timer = setTimeout(abort, timeout)
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      cache: 'no-store',
      credentials: 'omit',
      headers: {
        ...(typeof document === 'undefined' ? { 'Cache-Control': 'no-cache' } : {}),
        ...(body ? { 'Content-Type': 'application/json' } : {})
      },
      ...(body ? { method: 'POST', body } : {})
    })
    const limit = 8_000_000
    if (Number(response.headers.get('content-length')) > limit)
      throw new EvidenceError('This evidence package is too large for this reader.')
    const text = await response.text()
    if (text.length > limit) throw new EvidenceError('This evidence package is too large for this reader.')
    return { text, status: response.status, ok: response.ok, retryAfter: response.headers.get('retry-after') }
  } catch (e) {
    if (e instanceof EvidenceError) throw e
    throw new SourceError('The public source did not respond. Check your connection and try again.')
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', abort)
  }
}
function wait(ms: number, signal: AbortSignal) {
  cancelled(signal)
  return new Promise<void>((resolve, reject) => {
    const stop = () => {
      clearTimeout(timer)
      reject(new SourceError('Check cancelled.'))
    }
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', stop)
      resolve()
    }, ms)
    signal.addEventListener('abort', stop)
  })
}

export function retryDelay(header: string | null, attempt: number, now = Date.now()) {
  const fallback = 2500 * 2 ** attempt
  if (!header) return fallback
  const delay = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - now
  return Number.isNaN(delay) ? fallback : Math.max(fallback, delay)
}

// Only app-distributor configuration can choose a replica. Never derive an
// endpoint from a label or a service response. Operator keys remain pinned.
export function indexOrigins(network: Network) {
  const primary = network === 'main' ? process.env.EXPO_PUBLIC_DPP_MAIN_INDEX : process.env.EXPO_PUBLIC_DPP_TEST_INDEX
  const backup = network === 'main' ? process.env.EXPO_PUBLIC_DPP_MAIN_BACKUP : process.env.EXPO_PUBLIC_DPP_TEST_BACKUP
  const origins = [primary || sources[network].index, ...(backup ? [backup] : [])]
  for (const origin of origins) {
    try {
      if (origin.startsWith('https://') && new URL(origin).origin === origin) continue
    } catch {}
    throw new EvidenceError('Invalid passport service configuration.')
  }
  return [...new Set(origins)]
}
export function connections(network: Network, signal: AbortSignal, retrying?: (waiting: boolean) => void) {
  const { operators } = sources[network]
  const [index, backup] = indexOrigins(network)
  const used = { lookup: index!, policy: index! }
  let pendingRetries = 0
  async function indexRead(kind: 'lookup' | 'policy', body?: string) {
    const path = kind === 'lookup' ? '/lookup' : '/publisher-policy'
    for (let attempt = 0; ; attempt++) {
      cancelled(signal)
      const origin = attempt && backup ? backup : index!
      used[kind] = origin
      let delay = 500
      try {
        const response = await read(origin + path, signal, body, attempt ? 9000 : 6500)
        cancelled(signal)
        // No failover for empty, invalid or contradictory evidence, or for
        // access errors. Respect Retry-After even when a replica is configured.
        if (attempt || (response.status !== 429 && response.status !== 408 && response.status < 500)) return response
        if (response.retryAfter || response.status === 429) delay = retryDelay(response.retryAfter, 0)
        if (delay > 5000) return response
      } catch (error) {
        cancelled(signal)
        if (attempt || !(error instanceof SourceError)) throw error
      }
      if (++pendingRetries === 1) retrying?.(true)
      try {
        await wait(delay, signal)
      } finally {
        if (--pendingRetries === 0) retrying?.(false)
      }
    }
  }
  const explorer = 'https://api.whatsonchain.com/v1/bsv/' + network
  let nextRequest = 0
  let retries = 4
  let limited = false
  // Header, spend and raw transaction requests share the same anonymous quota.
  async function explorerRead(path: string, body?: string) {
    if (limited) throw new SourceError('Explorer rate limit reached.')
    for (let n = 0; n < 3; n++) {
      const start = Math.max(Date.now(), nextRequest)
      nextRequest = start + 1150
      await wait(start - Date.now(), signal)
      if (n > 0) retrying?.(false)
      let response
      try {
        response = await read(explorer + path, signal, body, 7000)
      } catch (error) {
        cancelled(signal)
        if (!(error instanceof SourceError) || n || !retries || path.startsWith('/block/')) throw error
        retries--
        retrying?.(true)
        continue
      }
      if (response.status !== 429 && response.status < 500) return response
      const delay = retryDelay(response.retryAfter, n)
      if (n === 2 || retries === 0 || delay > 15000) {
        limited = response.status === 429 || delay > 15000
        return response
      }
      retries--
      retrying?.(true)
      nextRequest = Math.max(nextRequest, Date.now() + delay)
    }
    throw new SourceError('Explorer unavailable.')
  }
  const headers = new Map<number, Promise<string>>()
  const coverage = new Map<number, string>()
  const blockTimes = new Map<number, string>()
  const header = async (height: number) => {
    const [primary, secondary] = await Promise.allSettled([
      explorerRead('/block/' + height + '/header'),
      read(
        'https://' + network + 'net-chaintracks.babbage.systems/findHeaderHexForHeight?height=' + height,
        signal,
        undefined,
        4500
      )
    ])
    cancelled(signal)
    const getRoot = (reply: typeof primary, other = false) => {
      if (reply.status !== 'fulfilled' || !reply.value.ok) return
      try {
        const json = JSON.parse(reply.value.text)
        const h = other ? (json.status === 'success' ? json.value : null) : json
        const root = other ? h?.merkleRoot : h?.merkleroot
        if (h?.height === height && typeof root === 'string' && hexId.test(root))
          return { root: root.toLowerCase() as string, time: h.time, hash: h.hash }
      } catch {
        /* An unreadable reply is unavailable, not a mismatch. */
      }
    }
    const a = getRoot(primary),
      b = getRoot(secondary, true)
    if (!a && !b) throw new SourceError('Header unavailable.')
    if (a && b && a.root !== b.root) {
      coverage.set(height, 'conflict')
      return ''
    }
    coverage.set(height, a && b ? 'both' : a ? 'WhatsOnChain' : 'Chaintracks')
    if (
      a &&
      b &&
      a.time === b.time &&
      Number.isSafeInteger(a.time) &&
      a.time > 0 &&
      a.time <= 0xffffffff &&
      typeof a.hash === 'string' &&
      hexId.test(a.hash) &&
      a.hash === b.hash
    )
      blockTimes.set(height, new Date(a.time * 1000).toISOString())
    return (a ?? b)!.root
  }
  const chainTracker: ChainTracker = {
    async isValidRootForHeight(root, height) {
      if (!Number.isSafeInteger(height) || height < 0 || !hexId.test(root)) return false
      if (!headers.has(height)) headers.set(height, header(height))
      return (await headers.get(height)) === root.toLowerCase()
    },
    async currentHeight() {
      throw new SourceError('No tip height selected.')
    }
  }
  const observer: LatestStateObserver = {
    id: 'whatsonchain',
    kind: 'spend-status',
    async observe({ tip }) {
      if (!tip) return { result: 'unavailable' }
      const response = await explorerRead('/tx/' + tip.txid + '/' + tip.outputIndex + '/spent')
      // The spend endpoint alone cannot distinguish an unspent output from a missing transaction.
      if (response.status === 404 && response.text.trim() === 'Not Found') return { result: 'not-found' }
      if (response.ok) {
        const tx = JSON.parse(response.text)
        if (typeof tx?.txid === 'string' && hexId.test(tx.txid)) return { result: 'spent', spendingTxid: tx.txid }
      }
      return { result: 'unavailable' }
    }
  }
  return {
    used,
    chainTracker,
    coverage,
    blockTimes,
    observer,
    async publication(subject: string): Promise<Pending | undefined> {
      if (!studioOrigin(subject)) return
      try {
        const response = await read(subject + '/history', signal, undefined, 3500)
        const data = JSON.parse(response.text)
        if (data?.subject !== subject || data.network !== network) return
        if (response.status === 409 && data.code === 'PUBLICATION_PENDING') return { code: data.code }
        if (
          response.ok &&
          data.code === 'BLOCK_PROOF_PENDING' &&
          Number.isSafeInteger(data.version) &&
          data.version === data.latestVersion &&
          Number.isSafeInteger(data.lastPublishedVersion) &&
          data.lastPublishedVersion >= 0 &&
          data.lastPublishedVersion < data.version
        ) {
          const row = data.entries?.[data.lastPublishedVersion - 1]
          if (
            row?.version === data.lastPublishedVersion &&
            row.proofPublished === true &&
            typeof row.record === 'string' &&
            /^[a-f0-9]{64}:[0-9]{1,10}$/.test(row.record)
          )
            return { code: data.code, lastPublishedVersion: data.lastPublishedVersion, lastPublishedRecord: row.record }
          return { code: data.code }
        }
      } catch {
        cancelled(signal)
      }
    },
    async lookup(query: { passportId: string } | { gs1Key: string }): Promise<unknown> {
      const r = await indexRead('lookup', JSON.stringify({ service: 'ls_dpp', query }))
      if (!r.ok) throw new SourceError('The passport service couldn’t find the records right now. Try again later.')
      try {
        return JSON.parse(r.text)
      } catch {
        throw new SourceError('Passcheck couldn’t read the reply from the passport service. Try again later.')
      }
    },
    async policy() {
      try {
        const r = await indexRead('policy')
        if (!r.ok) return
        const chain = JSON.parse(r.text)
        if (
          Array.isArray(chain) &&
          chain.length > 0 &&
          chain.length <= 512 &&
          chain.every(p => Number.isSafeInteger(p?.policyVersion) && p.policyVersion > 0)
        )
          return { chain: chain as PublisherPolicy[], operatorIdentityKeys: operators as Record<string, string> }
      } catch {
        cancelled(signal)
      }
    },
    // The bulk endpoint can reorder or omit rows. Bind each copy to exactly
    // one requested id. A missing or ambiguous reply cannot prove a match.
    async copies(ids: string[]) {
      if (!ids.length || ids.length > 20 || ids.some(id => !hexId.test(id)))
        throw new EvidenceError('Invalid copy request.')
      const result = new Map<string, string>()
      try {
        const reply = await explorerRead('/txs/hex', JSON.stringify({ txids: ids }))
        if ([404, 405, 413, 501].includes(reply.status)) return undefined
        if (!reply.ok) return result
        const rows = JSON.parse(reply.text)
        if (!Array.isArray(rows) || rows.length > ids.length) return result
        const requested = new Set(ids)
        for (const row of rows) {
          if (typeof row?.txid !== 'string' || !requested.delete(row.txid)) return new Map<string, string>()
          if (!row.error && typeof row.hex === 'string' && /^(?:[0-9a-f]{2})+$/i.test(row.hex))
            result.set(row.txid, row.hex.toLowerCase())
        }
      } catch {
        cancelled(signal)
      }
      return result
    },
    async copy(id: string) {
      try {
        const r = await explorerRead('/tx/' + id + '/hex')
        const hex = r.text.trim().toLowerCase()
        if (r.ok && /^(?:[0-9a-f]{2})+$/.test(hex)) return hex
      } catch {
        cancelled(signal)
      }
    }
  }
}
type PublicSources = ReturnType<typeof connections>
export type Connections = Omit<PublicSources, 'publication' | 'blockTimes' | 'coverage' | 'copies' | 'used'> &
  Partial<Pick<PublicSources, 'publication' | 'blockTimes' | 'coverage' | 'copies' | 'used'>>
