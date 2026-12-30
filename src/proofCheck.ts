import { bindSubject, EvidenceError, parseInput, scopeOf } from './identity'
import { outcome, statusOf, type Progress, type Result } from './verify'
import type { Verifier } from './client'
import { cancelled } from './sources'

export const labelMessages = {
  match: 'Item IDs match. A copied label can still match.',
  mismatch: 'Different passport ID. Check the original label.',
  limited: 'This ID does not identify an individual item.',
  unknown: 'Unable to compare. Use the complete product QR link.',
  failed: 'File checks failed. Ask for the original proof.'
}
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
export const proofPrivacy = 'Sends the public ID and record references to verification services. Your file stays here.'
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
  const state =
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
  const message = {
    failed: 'Public checks failed. Do not rely on this file.',
    retired: 'Passport retired. Ask for a current passport.',
    conflict: 'Records disagree. Ask the issuer to review this passport.',
    earlier: 'This file is out of date. Newer activity was found.',
    pending: 'The issuer reports an update awaiting publication.',
    matches: 'The signed records match the latest history found. This does not prove the item is genuine.',
    unknown: 'Could not confirm the latest history. Try again later.'
  }[state]
  return { state, message, current, relation }
}
