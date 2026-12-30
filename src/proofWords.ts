export type Notice = { title: string; body: string; tone: 'neutral' | 'warning' | 'danger' | 'match' }
export const notice = (title: string, body: string, tone: Notice['tone'] = 'neutral'): Notice => ({ title, body, tone })

export const labelCopy: Record<'match' | 'mismatch' | 'unknown' | 'limited' | 'failed', Notice> = {
  match: notice('The codes match', 'A copied label can match too. Check the serial number on the item.', 'match'),
  mismatch: notice(
    'The codes don’t match',
    'This file may belong to a different item. Check the label again.',
    'danger'
  ),
  unknown: notice('We couldn’t read this link', 'Scan the QR code again or paste the whole link.', 'warning'),
  limited: notice(
    'This code covers more than one item',
    'Ask for a passport with this item’s serial number.',
    'warning'
  ),
  failed: notice('We can’t compare this file', 'Ask the seller for the original passport file.', 'danger')
}
export const onlineCopy: Record<
  'failed' | 'retired' | 'conflict' | 'earlier' | 'pending' | 'matches' | 'unknown',
  Notice
> = {
  failed: notice('The online check failed', 'Don’t rely on this file. Ask the seller for a new one.', 'danger'),
  retired: notice('This passport is no longer in use', 'Ask the seller for a current passport.', 'danger'),
  conflict: notice('The records disagree', 'Don’t rely on this file. Ask the maker to check it.', 'danger'),
  earlier: notice(
    'This file is out of date',
    'There’s newer activity. Check what changed before you use this file.',
    'warning'
  ),
  pending: notice('An update is on the way', 'The new record isn’t ready to check yet. Try again later.', 'warning'),
  matches: notice('The file matches the online records', 'A matching file can’t prove the item is real.', 'match'),
  unknown: notice('We couldn’t check for updates', 'Try again later. This file may be out of date.', 'warning')
}
