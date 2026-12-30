import { EvidenceError } from '../identity'
import {
  checkBranch,
  openProof,
  proofFormat,
  type Enrollment,
  type PublicBranch,
  type PrivateEvidence,
  type PortableProof
} from './passport'
import type { Verifier, CheckOptions } from '../client'
import { cancelled } from '../sources'

export type Source =
  | { enrollment: Enrollment; proof: PortableProof }
  | {
      enrollment: Enrollment
      load: (signal: AbortSignal) => Promise<{ branch: PublicBranch; privateEvidence?: PrivateEvidence }>
    }

export function evidenceFormat(data: unknown) {
  const format = (data as { format?: unknown })?.format
  if (format === proofFormat) return 'brc280'
  if (format === 'passcheck-1') return 'legacy'
  throw new EvidenceError(
    'Unsupported evidence edition. Ask the issuer for the original public proof.',
    'UNSUPPORTED_FORMAT'
  )
}

// A trusted registry selects exactly one processor before the first lookup.
// Only explicitly enrolled test IDs reach the trial processor.
export function createPassportReader(legacy: Verifier, sources: readonly Source[]) {
  // Retain every observed spend, even if its successor wasn't authorised.
  // Never let a shorter refresh turn an already consumed unit into a live one.
  const observed = new Map<string, string[]>()
  const enrollments = sources.map(s => s.enrollment)
  return {
    clearCache: legacy.clearCache,
    async verify(text: string, options: CheckOptions = {}) {
      const rows = sources.filter(s => s.enrollment.trust.passportId === text.trim())
      if (!rows.length) return { kind: 'legacy' as const, report: await legacy.verify(text, options) }
      const source = rows[0]!
      if (rows.length !== 1 || options.previous)
        throw new EvidenceError('Conflicting passport origins. Check the original ID.')
      if (options.network !== 'test')
        throw new EvidenceError('This is a Testnet passport. Choose Testnet before checking it.')
      const signal = options.signal ?? new AbortController().signal
      cancelled(signal)
      options.progress?.('Finding the passport', 0)
      const branch = 'load' in source ? await source.load(signal) : undefined
      cancelled(signal)
      options.progress?.('Checking the history', 1)
      const report =
        'proof' in source
          ? openProof(source.proof, [source.enrollment])
          : checkBranch(source.enrollment, branch!.branch, branch!.privateEvidence)
      cancelled(signal)
      if ('load' in source) {
        const previous = observed.get(report.assetId) ?? []
        const spends = report.observedSpends.map(s => s.transaction!)
        if (previous.some((tx, i) => spends[i] !== tx))
          throw new EvidenceError(
            'This history omits or conflicts with a previously checked spend. Ask the issuer to reconcile it.'
          )
        observed.set(report.assetId, spends)
      }
      return { kind: 'brc280' as const, report }
    },
    async replay(data: unknown, signal: AbortSignal, credentials?: PrivateEvidence) {
      cancelled(signal)
      return evidenceFormat(data) === 'legacy'
        ? { kind: 'legacy' as const, report: await legacy.replay(data, signal) }
        : { kind: 'brc280' as const, report: openProof(data, enrollments, credentials) }
    }
  }
}
