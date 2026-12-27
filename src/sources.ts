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
      headers: { 'Cache-Control': 'no-cache', ...(body ? { 'Content-Type': 'application/json' } : {}) },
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

export function connections(network: Network, signal: AbortSignal, retrying?: (waiting: boolean) => void) {
  const { index, operators } = sources[network]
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
      const response = await read(explorer + path, signal, body)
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
        if (h?.height === height && typeof root === 'string' && hexId.test(root)) return root.toLowerCase() as string
      } catch {
        /* An unreadable reply is unavailable, not a mismatch. */
      }
    }
    const a = getRoot(primary),
      b = getRoot(secondary, true)
    if (!a && !b) throw new SourceError('Header unavailable.')
    if (a && b && a !== b) {
      coverage.set(height, 'conflict')
      return ''
    }
    coverage.set(height, a && b ? 'both' : a ? 'WhatsOnChain' : 'Chaintracks')
    return (a ?? b)!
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
    chainTracker,
    coverage,
    observer,
    async lookup(query: { passportId: string } | { gs1Key: string }): Promise<unknown> {
      const r = await read(index + '/lookup', signal, JSON.stringify({ service: 'ls_dpp', query }))
      if (!r.ok) throw new SourceError('The passport service couldn’t find the records right now. Try again later.')
      try {
        return JSON.parse(r.text)
      } catch {
        throw new SourceError('Passcheck couldn’t read the reply from the passport service. Try again later.')
      }
    },
    async policy() {
      try {
        const r = await read(index + '/publisher-policy', signal)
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
export type Connections = Omit<PublicSources, 'coverage' | 'copies'> &
  Partial<Pick<PublicSources, 'coverage' | 'copies'>>
