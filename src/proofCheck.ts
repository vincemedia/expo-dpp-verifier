import { bindSubject, EvidenceError, parseInput, scopeOf } from './identity'
import { outcome, statusOf, type Progress, type Result } from './verify'
import type { Verifier } from './client'
import { cancelled } from './sources'

import { labelCopy, onlineCopy } from './proofWords'
export const labelMessages = Object.fromEntries(
  Object.entries(labelCopy).map(([k, v]) => [k, v.title + '. ' + v.body])
) as Record<keyof typeof labelCopy, string>
function signed(r: Result) {
  return (
    outcome(r) !== 'failed' &&
    (['actorSignatures', 'subjectBinding', 'recordEncoding', 'linkage'] as const).every(k => statusOf(r, k) === 'pass')
  )
}
export function compareProofLabel(r: Result, text: string): keyof typeof labelMessages {
  if (!signed(r)) return 'failed'
  try {
    const input = parseInput(text)
    const subject = parseInput(r.subject)
    if (input.validDigit === false || subject.validDigit === false) return 'unknown'
    try {
      bindSubject(input, [r.subject], input.exact !== r.subject && input.discover)
    } catch {
      return 'mismatch'
    }
    return scopeOf(r.subject) === 'item' ? 'match' : 'limited'
  } catch {
    return 'unknown'
  }
}
export function fileRelation(file: Result, known: Result) {
  if (file.network !== known.network || file.subject !== known.subject || !signed(file) || !signed(known))
    return 'unknown'
  if (
    file.entries.some((e, i) => known.entries[i] && (known.entries[i]!.id !== e.id || known.entries[i]!.out !== e.out))
  )
    return 'conflict'
  return file.entries.length < known.entries.length
    ? 'earlier'
    : file.entries.length === known.entries.length
      ? 'same'
      : 'unknown'
}
export const proofPrivacy = 'We send the passport ID and record IDs. Your file stays here.'
export function canCheckOnline(file: Result) {
  return signed(file) && !!file.bundle && !file.subject.startsWith('https://draft.passcheck.invalid/')
}
// Derive the pin from a fresh local replay, never from a report or the file's metadata alone.
export async function checkProofOnline(
  client: Pick<Verifier, 'replay' | 'verify'>,
  data: unknown,
  signal: AbortSignal,
  known?: Result,
  progress?: Progress
) {
  cancelled(signal)
  const file = await client.replay(data, signal)
  if (!canCheckOnline(file)) throw new EvidenceError('Cannot check a draft or failed proof online.')
  if (known && fileRelation(file, known) === 'conflict')
    throw new EvidenceError('The file conflicts with a saved record.', 'HISTORY_MISMATCH')
  cancelled(signal)
  const previous = known && fileRelation(file, known) === 'earlier' ? { ...file, entries: known.entries } : file
  const current = await client.verify(file.subject, { signal, progress, network: file.network, exact: true, previous })
  cancelled(signal)
  const relation = fileRelation(file, current)
  const latest = current.report.observations.latestState
  const state: keyof typeof onlineCopy =
    outcome(current) === 'failed' || current.issuerRevoked
      ? 'failed'
      : current.entries.at(-1)?.op === 'RETIRE'
        ? 'retired'
        : latest === 'conflicting' || relation === 'conflict'
          ? 'conflict'
          : relation === 'earlier' || latest === 'superseded'
            ? 'earlier'
            : current.pending
              ? 'pending'
              : relation === 'same' && outcome(current) === 'passed' && latest === 'observed'
                ? 'matches'
                : 'unknown'
  const message = onlineCopy[state].title + '. ' + onlineCopy[state].body
  return { state, message, current, relation }
}
