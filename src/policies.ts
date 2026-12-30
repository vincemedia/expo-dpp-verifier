import { organisation, organisationGaps } from './organisation'
import type { RelatedReport } from './related'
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
  maxAgeMs?: number
}
export function definePolicy(rule: Rule) {
  const maxAge = rule.maxAgeMs ?? 300000
  if (!Number.isSafeInteger(maxAge) || maxAge < 1) throw RangeError('Invalid policy maximum age')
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
      const age = Date.now() - Date.parse(r.report.checkedAt)
      if (
        !(age >= 0 && age <= maxAge) ||
        r.offline ||
        saved ||
        r.report.observations.latestState !== 'observed' ||
        r.trustSources?.some(s => s.status !== 'current' || !s.expiresAt || !(Date.parse(s.expiresAt) > Date.now()))
      )
        missing.push('freshEvidence')
      if (r.pending) missing.push('publication')
      if (r.entries.at(-1)?.op === 'RETIRE') missing.push('activePassport')
      if (!rule.scopes.includes(scope)) missing.push('scope')
      if (identify(r.subject).validDigit === false) missing.push('checkDigit')
      if ((rule.compare && comparison !== 'match') || comparison === 'mismatch') missing.push('label')
      if (rule.bothHeaders && r.entries.some(e => e.block == null || r.headers?.[e.block] !== 'both'))
        missing.push('twoHeaderSources')
      const blocked = advice.severity === 'failed'
      const ready = !blocked && !missing.length && outcome(r) === 'passed'
      function decisionTitle() {
        if (blocked) return advice.title
        if (ready) return 'Required checks passed'
        if (
          r.entries.at(-1)?.op === 'RETIRE' ||
          outcome(r) !== 'passed' ||
          r.report.observations.latestState !== 'observed' ||
          r.network === 'test' ||
          !r.issuer ||
          statusOf(r, 'issuerAuthority') !== 'pass' ||
          statusOf(r, 'schema') !== 'pass'
        )
          return advice.title
        if (missing.includes('production')) return 'Sample only'
        if (missing.includes('scope')) return 'Different passport needed'
        if (missing.includes('checkDigit')) return 'Check the product code'
        if (missing.includes('freshEvidence')) return 'Check again online'
        if (missing.includes('label')) return 'Compare the label'
        return 'Review needed'
      }
      const title = decisionTitle()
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
  const value = process.env.EXPO_PUBLIC_VERIFICATION_POLICY || organisation.purpose
  if (!value) return 'purchase'
  if (!Object.hasOwn(policies, value)) throw Error('Unknown verification policy')
  return value as Purpose
}
export function guidance(
  r: Result,
  purpose: Purpose,
  comparison: Comparison = 'unchecked',
  saved = false,
  related?: RelatedReport
) {
  const decision = policies[purpose].evaluate(r, comparison, saved)
  const gaps = organisationGaps(r, comparison === 'match', saved ? undefined : related)
  if (gaps.length && decision.severity !== 'failed') {
    const missing = [...decision.missing, ...gaps]
    if (decision.severity === 'passed')
      return {
        ...decision,
        missing,
        severity: 'review' as const,
        title: 'More checks needed',
        advice: gaps[0] + '. Open Product claims for details.'
      }
    if (purpose !== 'purchase') return { ...decision, missing }
    return { ...decision, ...assess(r, comparison), severity: 'review' as const, missing }
  }
  if (purpose !== 'purchase') return decision
  const consumer = assess(r, comparison)
  return consumer.severity === 'passed' && decision.severity !== 'passed' ? decision : { ...decision, ...consumer }
}
