import { EVIDENCE_CHECK_NAMES } from '@bsv/dpp-protocol'
import { bindSubject, exactInput, parseInput, SIGNED_SAMPLE } from './identity'
import { sources } from './sources'
import type { Result } from './verify'

export const historyKey = 'passcheck.history.1'
// Keep each AsyncStorage value well below Android's cursor window, even for multibyte text.
const maxLength = 420000
export function mergeHistory(items: Result[], next: Result) {
  if (JSON.stringify([next]).length > maxLength) throw new RangeError('This report is too large to save.')
  const updated = [next, ...items.filter(r => r.subject !== next.subject || r.network !== next.network)].slice(0, 20)
  while (updated.length > 1 && JSON.stringify(updated).length > maxLength) updated.pop()
  return updated
}

const isText = (v: unknown) => typeof v === 'string'
const validStatus = new Set(['pass', 'fail', 'unknown', 'not-applicable'])
function consistentHistory({ report, entries }: Result) {
  const genesis = report.expectedSubject.expectedGenesisOutpoint
  const first = entries[0]!
  const last = entries.at(-1)!
  if (genesis && (genesis.txid !== first.id || genesis.outputIndex !== first.out)) return false
  if (new Set(entries.map(e => e.id)).size !== entries.length) return false
  if (report.observations.latestState === 'observed' && last.copy !== 'pass') return false
  // The protocol can stop inspecting a failed history before reaching its last entry.
  if (report.checks.some(c => c.status === 'fail')) return true
  const refs = report.checks.find(c => c.name === 'subjectBinding')?.evidenceRefs
  return (
    report.suppliedTip?.txid === last.id &&
    report.suppliedTip.outputIndex === last.out &&
    refs?.length === entries.length &&
    entries.every((e, i) => refs[i] === e.id + ':' + e.out)
  )
}
// Reject damaged or incompatible rows individually before any of their fields reach native views.
// These structural checks do not re-verify the saved evidence.
function readable(r: Result) {
  try {
    const { network, report, entries, subject } = r
    if (network !== 'main' && network !== 'test') return false
    const input = r.exact ? exactInput(r.requested) : parseInput(r.requested)
    bindSubject(input, [subject], input.exact !== subject)
    return (
      typeof r.exact === 'boolean' &&
      r.sample === (network === 'main' && subject === SIGNED_SAMPLE) &&
      r.source === sources[network].index &&
      isText(r.name) &&
      !!r.name &&
      (r.policyVersion == null || Number.isSafeInteger(r.policyVersion)) &&
      Array.isArray(r.facts) &&
      r.facts.every(pair => Array.isArray(pair) && pair.length === 2 && pair.every(isText)) &&
      Array.isArray(entries) &&
      entries.length > 0 &&
      entries.length <= 100 &&
      entries.every(
        e =>
          isText(e.id) &&
          /^[a-f0-9]{64}$/.test(e.id) &&
          Number.isInteger(e.out) &&
          e.out >= 0 &&
          e.out <= 0xffffffff &&
          isText(e.op) &&
          isText(e.actor) &&
          isText(e.time) &&
          (e.note == null || isText(e.note)) &&
          (e.block == null || Number.isSafeInteger(e.block)) &&
          ['pass', 'fail', 'unknown'].includes(e.copy)
      ) &&
      report.reportVersion === '2' &&
      report.policyId === 'bsva-public-' + network &&
      report.expectedSubject.passportId === subject &&
      isText(report.checkedAt) &&
      Number.isFinite(Date.parse(report.checkedAt)) &&
      ['observed', 'unknown', 'superseded', 'conflicting'].includes(report.observations.latestState) &&
      Array.isArray(report.checks) &&
      report.checks.length === EVIDENCE_CHECK_NAMES.length &&
      EVIDENCE_CHECK_NAMES.every(name => report.checks.some(c => c.name === name)) &&
      report.checks.every(
        c =>
          validStatus.has(c.status) &&
          Array.isArray(c.evidenceRefs) &&
          (c.reasonCode == null || isText(c.reasonCode)) &&
          (c.scope?.stateIndex == null || Number.isSafeInteger(c.scope.stateIndex))
      ) &&
      consistentHistory(r)
    )
  } catch {
    return false
  }
}
export function readHistory(raw: string | null): Result[] {
  try {
    if (!raw || raw.length > maxLength) return []
    const list = JSON.parse(raw)
    if (Array.isArray(list)) return list.slice(0, 20).filter(readable)
  } catch {}
  return []
}
