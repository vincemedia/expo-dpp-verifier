import { EvidenceError } from './identity'
import { PublicationPending, NotFound } from './sources'
import { notice, onlineCopy, type Notice } from './proofWords'
import { outcome, statusOf, type Result } from './verify'
import { canCheckOnline, fileRelation, type checkProofOnline, type compareProofLabel } from './proofCheck'

export type OnlineAnswer = Awaited<ReturnType<typeof checkProofOnline>>
export type LabelResult = ReturnType<typeof compareProofLabel>
export { labelCopy } from './proofWords'
export function fileNotice(file: Result, live?: OnlineAnswer, known?: Result): Notice {
  if (file.issuerRevoked || statusOf(file, 'issuerAuthority') === 'fail' || outcome(file) === 'failed')
    return notice('The file failed a check', 'Don’t rely on it. Ask the seller for the original file.', 'danger')
  if (file.entries.at(-1)?.op === 'RETIRE') return onlineCopy.retired
  if (file.subject.startsWith('https://draft.passcheck.invalid/'))
    return notice('Practice file', 'This passport hasn’t been published.', 'warning')
  if (live) {
    if (live.state === 'earlier' && live.current.entries.length > file.entries.length)
      return notice(
        'This file is out of date',
        'You have version ' +
          file.entries.length +
          '. We found version ' +
          live.current.entries.length +
          ' online. Review the changes before you use it.',
        'warning'
      )
    return onlineCopy[live.state]
  }
  const relation = known && fileRelation(file, known)
  if (relation === 'earlier')
    return notice(
      'You have a newer copy',
      'Your saved report has more updates. Check online for the latest version.',
      'warning'
    )
  if (relation === 'conflict')
    return notice('This file differs from your saved copy', 'Ask the seller which file belongs to this item.', 'danger')
  if (!canCheckOnline(file))
    return notice(
      'Some checks are missing',
      'We couldn’t confirm the file’s history. Ask the seller for the full file.',
      'warning'
    )
  return notice('File checked on this device', 'The signed entries match. Check online to see if anything changed.')
}
export function issuerNote(r: Result) {
  if (r.issuerRevoked) return 'The signing key was cancelled.'
  if (statusOf(r, 'issuerAuthority') === 'fail') return 'We couldn’t verify the signer.'
  if (statusOf(r, 'issuerAuthority') === 'pass' && r.issuer) return 'Issued by ' + r.issuer
  return 'We couldn’t confirm who issued this passport.'
}
export function onlineProblem(error: unknown): Notice {
  if (error instanceof PublicationPending) return onlineCopy.pending
  if (error instanceof NotFound)
    return notice('No online record found', 'Ask the seller for the latest passport link.', 'warning')
  if (error instanceof EvidenceError) return error.code === 'CHECK_FAILED' ? onlineCopy.failed : fileProblem(error)
  return notice(
    'We couldn’t check online',
    'Check your connection and try again. Your original file is still here.',
    'warning'
  )
}
export function fileProblem(error: unknown): Notice {
  const retry = 'Ask the seller for the original passport file.'
  if (error instanceof EvidenceError) {
    switch (error.code) {
      case 'WRONG_PASSPORT':
        return notice(
          'Two different passport IDs',
          'The ID in the file doesn’t match the signed records. ' + retry,
          'danger'
        )
      case 'INVALID_FILE':
        return notice('The file has unexpected details', 'It may have been edited. ' + retry, 'danger')
      case 'INVALID_RECORD':
        return notice('We couldn’t read the records', retry, 'danger')
      case 'PROOF_INCOMPLETE':
        return notice('Records are missing', 'Ask the seller for a file with the full history.', 'warning')
      case 'HISTORY_MISMATCH':
        return notice(
          'The records don’t match',
          'The online history changed or left out an entry. Don’t rely on this file.',
          'danger'
        )
      case 'LIMIT_EXCEEDED':
        return notice('This file is too large', error.message, 'warning')
      case 'UNSUPPORTED_FORMAT':
        return notice(
          'This file type isn’t supported',
          'Choose a Passcheck proof file ending in .json. A report won’t work.',
          'warning'
        )
      default:
        return notice('We couldn’t check this file', error.message, 'danger')
    }
  }
  return notice('We couldn’t open this file', 'Choose a Passcheck proof file ending in .json, up to 6 MB.', 'warning')
}
export const fileSteps = [
  'Finding this passport',
  'Checking the signatures',
  'Looking for updates',
  'Comparing public records'
]
