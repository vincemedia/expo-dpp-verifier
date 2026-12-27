import { translate, type Language } from './strings'
import { identify } from './identity'
import type { Result } from './verify'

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
