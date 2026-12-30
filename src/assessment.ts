import { identify } from './identity'
import { outcome, statusOf, type Result } from './verify'

// A label comparison is a user's observation in this view. It must never
// change protocol findings, saved history, or the evidence used for replay.
export type Comparison = 'unchecked' | 'match' | 'mismatch'
export function assess(r: Result, comparison: Comparison = 'unchecked') {
  const history = outcome(r)
  const issuer = statusOf(r, 'issuerAuthority')
  const retired = r.entries.at(-1)?.op === 'RETIRE'
  const mismatch = comparison === 'mismatch'
  const issue = (title: string, advice: string, severity: 'failed' | 'review' = 'review') => ({
    title,
    advice,
    severity
  })
  if (r.issuerRevoked || issuer === 'fail')
    return issue(
      r.issuerRevoked ? 'Issuer key revoked' : 'Issuer check failed',
      'Ask the seller for a different passport.',
      'failed'
    )
  if (history === 'failed') return issue('Checks failed', 'Ask the seller for a different passport.', 'failed')
  if (mismatch) return issue('Check the label again', 'This passport may belong to another item.', 'failed')
  if (retired) return issue('Passport retired', 'Ask the seller for a current passport.')
  if (history === 'review') return issue('Review needed', 'Ask the seller for a current passport.')
  if (r.pending)
    return issue('An update is on the way', 'The new record isn’t ready yet. Check again before you use this passport.')
  if (history === 'partial') return issue('Checks incomplete', 'Try again when you’re online.')
  if (r.report.observations.latestState !== 'observed')
    return issue('Latest update unknown', 'Check again before relying on this record.')
  if (r.network === 'test') return issue('Test passport', 'For practice only.')
  if (issuer !== 'pass' || !r.issuer)
    return issue('We can’t confirm who issued this', 'Ask the seller for the maker’s name and compare the label.')
  if (statusOf(r, 'schema') !== 'pass') return issue('Product format unchecked', 'Confirm the details with the issuer.')
  const { serial, lot, gtin } = identify(r.subject)
  if (!serial && lot)
    return issue(
      comparison === 'match' ? 'Batch numbers match' : 'Check the batch',
      'This record covers a batch. It can’t identify a single item.'
    )
  if (!serial && gtin) return issue('Model only', 'Check the product code. All items of this model share this record.')
  if (!serial) return issue('No serial to compare', 'Confirm the details with the issuer.')
  if (comparison !== 'match') return issue('Check the item', 'Compare the serial on the label.')
  return { severity: 'passed' as const, title: 'Serial numbers match', advice: 'A copied label can also match.' }
}
