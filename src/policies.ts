import { assess, type Comparison } from './assessment'
import { identify, scopeOf } from './identity'
import { core, outcome, statusOf, type Finding, type Result } from './verify'

type Scope = ReturnType<typeof scopeOf>
export type Rule = {
  label: string
  scopes: readonly Scope[]
  compare: boolean
  next: string
  hold: string
  extra?: readonly Finding[]
  bothHeaders?: boolean
}
export function definePolicy(rule: Rule) {
  const required: Finding[] = [
    ...core,
    'recordEncoding',
    'subjectBinding',
    'issuerAuthority',
    'schema',
    ...(rule.extra ?? [])
  ]
  return {
    ...rule,
    required,
    evaluate(r: Result, comparison: Comparison = 'unchecked', saved = false) {
      const advice = assess(r, comparison)
      const scope = scopeOf(r.subject)
      const missing: string[] = required.filter(id => statusOf(r, id) !== 'pass')
      if (!r.issuer || r.issuerRevoked) missing.push('approvedIssuer')
      if (r.network !== 'main' || r.sample) missing.push('production')
      if (
        r.offline ||
        saved ||
        r.report.observations.latestState !== 'observed' ||
        r.trustSources?.some(s => s.status !== 'current')
      )
        missing.push('freshEvidence')
      if (r.entries.at(-1)?.op === 'RETIRE') missing.push('activePassport')
      if (!rule.scopes.includes(scope)) missing.push('scope')
      if (identify(r.subject).validDigit === false) missing.push('checkDigit')
      if ((rule.compare && comparison !== 'match') || comparison === 'mismatch') missing.push('label')
      if (rule.bothHeaders && r.entries.some(e => e.block == null || r.headers?.[e.block] !== 'both'))
        missing.push('twoHeaderSources')
      const blocked = advice.severity === 'failed'
      const ready = !blocked && !missing.length && outcome(r) === 'passed'
      const title = blocked
        ? advice.title
        : ready
          ? 'Required checks passed'
          : advice.severity === 'review' &&
              ![
                'No serial to compare',
                'Model only',
                'Check the batch',
                'Batch numbers match',
                'Check the item'
              ].includes(advice.title)
            ? advice.title
            : missing.includes('scope')
              ? 'Different passport needed'
              : missing.includes('checkDigit')
                ? 'Check the product code'
                : missing.includes('freshEvidence')
                  ? 'Check again online'
                  : missing.includes('label')
                    ? 'Compare the label'
                    : 'Review needed'
      return {
        severity: blocked ? ('failed' as const) : ready ? ('passed' as const) : ('review' as const),
        title,
        advice: ready ? rule.next : rule.hold,
        missing
      }
    }
  }
}
export const receivingPolicy = definePolicy({
  label: 'Warehouse receiving',
  scopes: ['batch', 'item'],
  compare: true,
  next: 'Match the product and quantity to the purchase order.',
  hold: 'Hold this delivery. Check the batch or serial and ask the supplier for current evidence.'
})
export const policies = {
  purchase: definePolicy({
    label: 'Buying a product',
    scopes: ['item'],
    compare: true,
    next: 'Compare the product and ask for proof of purchase.',
    hold: 'Check the label and ask the seller for the missing evidence.'
  }),
  resale: definePolicy({
    label: 'Buying second-hand',
    scopes: ['item'],
    compare: true,
    next: 'Review repairs and ask for a receipt. A passport can’t prove ownership.',
    hold: 'Pause the purchase. Ask for the item’s serial, repair records and receipt.'
  }),
  receiving: receivingPolicy,
  repair: definePolicy({
    label: 'Repair',
    scopes: ['item'],
    compare: true,
    next: 'Check service history and confirm compatible parts with the maker.',
    hold: 'Confirm the serial and service instructions with the maker before work.'
  }),
  recycling: definePolicy({
    label: 'Recycling',
    scopes: ['model', 'batch', 'item'],
    compare: false,
    next: 'Match the model and confirm materials with your recycling centre.',
    hold: 'Ask the maker for material and disposal guidance before sorting.'
  }),
  compliance: definePolicy({
    label: 'Evidence review',
    scopes: ['model', 'batch', 'item', 'unspecified'],
    compare: false,
    bothHeaders: true,
    next: 'Export the evidence for review. These checks do not certify compliance.',
    hold: 'Review the missing evidence and both header sources before filing.'
  })
}
export type Purpose = keyof typeof policies
export const purposes = Object.keys(policies) as Purpose[]
export function defaultPurpose(): Purpose {
  const value = process.env.EXPO_PUBLIC_VERIFICATION_POLICY
  if (!value) return 'purchase'
  if (!Object.hasOwn(policies, value)) throw Error('Unknown verification policy')
  return value as Purpose
}
export function guidance(r: Result, purpose: Purpose, comparison: Comparison = 'unchecked', saved = false) {
  const decision = policies[purpose].evaluate(r, comparison, saved)
  if (purpose !== 'purchase') return decision
  const consumer = assess(r, comparison)
  return consumer.severity === 'passed' && decision.severity !== 'passed' ? decision : { ...decision, ...consumer }
}
