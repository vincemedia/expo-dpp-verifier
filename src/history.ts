import { EVIDENCE_CHECK_NAMES } from '@bsv/dpp-protocol'
import { bindSubject, exactInput, identify, parseInput, SIGNED_SAMPLE, type Network } from './identity'
import { indexOrigins, sources } from './sources'
import { outcome, type Result } from './verify'

export const historyKey = 'passcheck.history.1'
// Keep each AsyncStorage value well below Android's cursor window, even for multibyte text.
const maxLength = 420000
export function searchHistory(items: Result[], query: string) {
  const words = query.toLowerCase().trim().split(/\s+/)
  if (!words[0]) return items
  return items.filter(r => {
    const id = identify(r.subject)
    const values = [
      r.name,
      r.subject,
      r.requested,
      id.serial,
      id.lot,
      id.gtin,
      r.network + 'net',
      ...r.entries.map(e => e.id)
    ]
    const haystack = values.join(' ').toLowerCase()
    return words.every(word => haystack.includes(word))
  })
}

export type HistoryFilter = 'all' | ReturnType<typeof outcome>
export function filterHistory(items: Result[], query: string, filter: HistoryFilter) {
  const matches = searchHistory(items, query)
  const counts = { all: matches.length, passed: 0, failed: 0, partial: 0, review: 0 }
  const visible = matches.filter(r => {
    const state = outcome(r)
    counts[state]++
    return filter === 'all' || filter === state
  })
  return { counts, visible }
}

export function savedFor(items: Result[], text: string, network: Network, exact: boolean) {
  try {
    const input = exact ? exactInput(text) : parseInput(text)
    const sameNetwork = items.filter(r => r.network === network)
    const signed = sameNetwork.find(r => r.subject === input.exact)
    if (signed || exact) return signed
    // A cached alias is only useful when it resolves to one known report.
    const matches = sameNetwork.filter(r => {
      try {
        return bindSubject(input, [r.subject], true) === r.subject
      } catch {
        return false
      }
    })
    return matches.length === 1 ? matches[0] : undefined
  } catch {
    return undefined
  }
}

export function keepPrevious(previous: Result | undefined, next: Result) {
  return (
    !!previous &&
    previous.network === next.network &&
    previous.subject === next.subject &&
    previous.entries.length === next.entries.length &&
    previous.entries.every((e, i) => e.id === next.entries[i]?.id && e.out === next.entries[i]?.out) &&
    !next.pending &&
    outcome(next) === 'partial' &&
    outcome(previous) !== 'partial'
  )
}
export const sameProduct = (a: Result, b: Result) => a.subject === b.subject && a.network === b.network
export function mergeHistory(items: Result[], next: Result) {
  const prior = items.find(r => sameProduct(r, next))
  const recent = prior?.pinned ? { ...next, pinned: true } : next
  const updated = [recent, ...items.filter(r => !sameProduct(r, next))]
    .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned))
    .slice(0, 20)
  if (!updated.includes(recent)) throw new RangeError('Unpin a report before adding another.')
  // Prefer keeping 20 readable reports. Discard the oldest replay material before a report.
  let size = JSON.stringify(updated).length
  for (let i = updated.length - 1; i >= 0 && size > maxLength; i--) {
    const row = updated[i]!
    if (row.bundle) {
      updated[i] = { ...row, bundle: undefined }
      size = JSON.stringify(updated).length
    }
  }
  while (size > maxLength) {
    const last = updated.at(-1)!
    if (last.pinned || last === recent || sameProduct(last, next))
      throw new RangeError('This report is too large to save.')
    updated.pop()
    size = JSON.stringify(updated).length
  }
  return updated
}
export function togglePin(items: Result[], item: Result) {
  const sorted = items
    .map(r => (sameProduct(r, item) ? { ...r, pinned: !r.pinned } : r))
    .sort(
      (a, b) =>
        Number(!!b.pinned) - Number(!!a.pinned) || Date.parse(b.report.checkedAt) - Date.parse(a.report.checkedAt)
    )
  if (sorted.filter(r => r.pinned).length > 5 || JSON.stringify(sorted).length > maxLength)
    throw new RangeError('Pin limit reached')
  return sorted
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
      (r.pinned == null || typeof r.pinned === 'boolean') &&
      (r.trustSources == null ||
        (Array.isArray(r.trustSources) &&
          r.trustSources.every(
            s =>
              isText(s.id) &&
              ['current', 'cached', 'unavailable'].includes(s.status) &&
              (s.version == null || Number.isSafeInteger(s.version)) &&
              (s.expiresAt == null || isText(s.expiresAt))
          ))) &&
      (r.issuer == null || isText(r.issuer)) &&
      (r.issuerRevoked == null ||
        (r.issuerRevoked === true &&
          !r.issuer &&
          report.checks.some(c => c.name === 'issuerAuthority' && c.status === 'fail'))) &&
      (r.headers == null ||
        (typeof r.headers === 'object' &&
          !Array.isArray(r.headers) &&
          Object.entries(r.headers).every(
            ([height, source]) =>
              /^\d+$/.test(height) && ['both', 'WhatsOnChain', 'Chaintracks', 'conflict'].includes(source)
          ))) &&
      (r.pending === undefined ||
        (r.pending &&
          ['PUBLICATION_PENDING', 'BLOCK_PROOF_PENDING'].includes(r.pending.code) &&
          (r.pending.lastPublishedVersion === undefined ||
            (Number.isSafeInteger(r.pending.lastPublishedVersion) &&
              r.pending.lastPublishedVersion > 0 &&
              r.pending.lastPublishedVersion <= entries.length &&
              r.pending.lastPublishedRecord ===
                entries[r.pending.lastPublishedVersion - 1]!.id +
                  ':' +
                  entries[r.pending.lastPublishedVersion - 1]!.out)))) &&
      !r.offline &&
      (r.bundle == null ||
        (r.bundle.format === 'passcheck-1' &&
          r.bundle.network === network &&
          r.bundle.subject === subject &&
          Array.isArray(r.bundle.records) &&
          r.bundle.records.length === entries.length &&
          r.bundle.records.every(row => Number.isSafeInteger(row?.outputIndex) && isText(row?.beef)))) &&
      typeof r.exact === 'boolean' &&
      r.sample === (network === 'main' && subject === SIGNED_SAMPLE) &&
      (r.source === sources[network].index || indexOrigins(network).includes(r.source)) &&
      (r.policySource === undefined ||
        r.policySource === sources[network].index ||
        indexOrigins(network).includes(r.policySource)) &&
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
          (e.blockTime == null ||
            (isText(e.blockTime) &&
              Number.isFinite(Date.parse(e.blockTime)) &&
              e.block != null &&
              r.headers?.[e.block] === 'both')) &&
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
          c.evidenceRefs.every(isText) &&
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
