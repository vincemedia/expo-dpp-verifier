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
async function read(url: string, signal: AbortSignal, body?: string) {
  cancelled(signal)
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort)
  const timer = setTimeout(abort, 12000)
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
  async function explorerRead(path: string) {
    if (limited) throw new SourceError('Explorer rate limit reached.')
    for (let n = 0; n < 3; n++) {
      const start = Math.max(Date.now(), nextRequest)
      nextRequest = start + 1150
      await wait(start - Date.now(), signal)
      if (n > 0) retrying?.(false)
      const response = await read(explorer + path, signal)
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
  const chainTracker: ChainTracker = {
    async isValidRootForHeight(root, height) {
      if (!Number.isSafeInteger(height) || height < 0 || !hexId.test(root)) return false
      if (!headers.has(height))
        headers.set(
          height,
          (async () => {
            const response = await explorerRead('/block/' + height + '/header')
            if (!response.ok) throw new SourceError('Header source unavailable.')
            const header = JSON.parse(response.text)
            if (typeof header?.merkleroot !== 'string' || !hexId.test(header.merkleroot) || header.height !== height)
              throw new SourceError('Header unavailable.')
            return header.merkleroot.toLowerCase() as string
          })()
        )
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
export type Connections = ReturnType<typeof connections>
