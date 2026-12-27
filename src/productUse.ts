import { translate, type Language } from './strings'
import { identify } from './identity'
import { outcome, type Result } from './verify'
import { assess, type Comparison } from './assessment'

// A passport can report an end date or a duration. A duration alone cannot
// establish when cover began. Keep calendar dates independent of the phone's zone.
export function warrantyFor(r: Pick<Result, 'facts' | 'name' | 'sample' | 'subject'>, language: Language) {
  const facts = new Map(r.facts)
  const date = facts.get('Warranty until')
  const duration = facts.get('Guarantee')
  const t = (key: string) => translate(key, language)
  let value
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const day = new Date(date + 'T00:00:00Z')
    if (Number.isFinite(day.getTime()) && day.toISOString().slice(0, 10) === date)
      value = day.toLocaleDateString(language === 'en' ? 'en-GB' : language, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        timeZone: 'UTC'
      })
  }
  const dated = !!value
  if (!value && duration && /^[1-9]\d{0,3} months$/.test(duration)) {
    const months = Number.parseInt(duration, 10)
    value = months + ' ' + t(months === 1 ? 'month' : 'months')
  }
  if (!value) return
  const label = dated ? 'Warranty until' : 'Guarantee'
  const serial = identify(r.subject).serial
  const question = [
    r.sample ? t('FICTIONAL SAMPLE') : '',
    t('Can you confirm the warranty for this item?'),
    r.name,
    serial ? t('Serial') + ' · ' + serial : '',
    t('From the passport') + ' · ' + t(label) + ' · ' + value
  ]
    .filter(Boolean)
    .join('\n')
  return { label, value, question }
}

// Copy only the fields needed for the request. Never insert an address,
// contact, care instructions or arbitrary event text into an outgoing message.
export function productNotes(r: Result, language: Language, comparison: Comparison, saved: boolean) {
  if (
    outcome(r) !== 'passed' ||
    comparison === 'mismatch' ||
    r.entries.at(-1)?.op === 'RETIRE' ||
    r.network !== 'main' ||
    r.issuerRevoked
  )
    return
  const t = (key: string) => translate(key, language)
  const facts = new Map(r.facts)
  const warranty = warrantyFor(r, language)
  const serial = identify(r.subject).serial
  const details = [
    r.sample ? t('FICTIONAL SAMPLE') : '',
    r.name,
    ...['Manufacturer', 'Model'].map(key => (facts.get(key) ? t(key) + ' · ' + facts.get(key) : '')),
    warranty ? t(warranty.label) + ' · ' + warranty.value : ''
  ].filter(Boolean)
  const repair = [
    ...details,
    serial ? t('Serial') + ' · ' + serial : '',
    t('Can you confirm repair options, cost and warranty coverage?')
  ]
    .filter(Boolean)
    .join('\n')
  const resale = [
    ...details,
    t(saved ? 'Saved report' : 'Checked on this device') + ' · ' + r.report.checkedAt,
    t('History checks passed'),
    t(assess(r, comparison).title),
    t('Please scan the passport yourself and compare the label. Ask for proof of purchase and repair receipts.')
  ].join('\n')
  return { repair, resale, warranty }
}
