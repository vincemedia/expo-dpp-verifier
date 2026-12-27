import { CopyCache } from './cache'
import { configuredDirectories, type TrustProvider } from './directories'
import type { Network } from './identity'
import { cancelled, connections, SourceError, type Connections } from './sources'
import { verify, replayEvidence, type Progress, type Result } from './verify'

export type VerifierOptions = {
  connect?: (network: Network, signal: AbortSignal, retrying?: (waiting: boolean) => void) => Connections
  trustProviders?: TrustProvider[]
  maxEntries?: number
  timeoutMs?: number
  cacheMs?: number
}
export type CheckOptions = {
  network?: Network
  signal?: AbortSignal
  previous?: Result
  exact?: boolean
  progress?: Progress
  retrying?: (waiting: boolean) => void
}
export function createVerifier({
  connect = connections,
  trustProviders = configuredDirectories(),
  maxEntries = 100,
  timeoutMs = 45000,
  cacheMs
}: VerifierOptions = {}) {
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 300000)
    throw RangeError('Invalid verification timeout')
  const cache = new CopyCache(cacheMs)
  return {
    clearCache: () => cache.clear(),
    replay: (data: unknown, signal: AbortSignal, progress?: Progress) =>
      replayEvidence(data, signal, progress, trustProviders, maxEntries),
    async verify(
      link: string,
      { network = 'main', signal, progress, previous, exact = false, retrying }: CheckOptions = {}
    ): Promise<Result> {
      if (network !== 'main' && network !== 'test') throw RangeError('Invalid network')
      if (signal) cancelled(signal)
      const controller = new AbortController()
      const abort = () => controller.abort()
      signal?.addEventListener('abort', abort)
      const timer = setTimeout(abort, timeoutMs)
      const deadline = Date.now() + timeoutMs
      const stopped = new Promise<never>((_, reject) =>
        controller.signal.addEventListener('abort', () =>
          reject(new SourceError(signal?.aborted ? 'Check cancelled.' : 'Check timed out. Try again.'))
        )
      )
      try {
        const run = verify(
          link,
          network,
          controller.signal,
          (...args) => {
            if (!controller.signal.aborted) progress?.(...args)
          },
          connect(network, controller.signal, retrying),
          { previous, exact, maxEntries, cache, trustProviders }
        )
        const result = await Promise.race([run, stopped])
        if (Date.now() >= deadline) throw new SourceError('Check timed out. Try again.')
        return result
      } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', abort)
      }
    }
  }
}
export type Verifier = ReturnType<typeof createVerifier>
