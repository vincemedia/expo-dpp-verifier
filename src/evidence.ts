import { Transaction, Utils } from '@bsv/sdk'
import { findDppOutputs, verifyOwnerBlob } from '@bsv/dpp-protocol'
import { EvidenceError } from './identity'
import { outcome, replayEvidence, statusOf, type EvidenceBundle, type Result } from './verify'

export function publication(r: Result) {
  if (r.subject.startsWith('https://draft.passcheck.invalid/')) return 'Unpublished practice draft'
  if (r.offline) return 'Offline · publication not checked'
  if (statusOf(r, 'inclusion') === 'fail' || statusOf(r, 'copies') === 'fail') return 'Public evidence conflicts'
  const state = r.report.observations.latestState
  if (state === 'conflicting') return 'Conflicting updates found'
  if (state === 'superseded') return 'Newer activity found'
  if (r.pending)
    return r.pending.code === 'PUBLICATION_PENDING'
      ? 'Issuer reports publication pending'
      : 'Issuer reports block proof pending'
  if (statusOf(r, 'inclusion') === 'pass')
    return state === 'observed' ? 'Included in a block' : 'Included · latest version unknown'
  return r.report.checks.find(c => c.name === 'inclusion')?.reasonCode === 'proof-absent'
    ? 'Block proof missing'
    : 'Block confirmation unavailable'
}
export function evidenceSummary(r: Result) {
  const failed = outcome(r) === 'failed'
  const signed =
    !failed &&
    (['actorSignatures', 'linkage', 'recordEncoding', 'subjectBinding'] as const).every(k => statusOf(r, k) === 'pass')
  const authority = statusOf(r, 'issuerAuthority')
  return {
    publicData: failed
      ? 'A check failed · do not rely on these details'
      : signed
        ? 'Public details covered by author signatures'
        : 'Author or record checks incomplete',
    issuer: r.issuerRevoked
      ? 'Issuer key revoked'
      : authority === 'pass'
        ? r.issuer || 'Issuer recognised'
        : authority === 'fail'
          ? 'Issuer check failed'
          : 'Issuer unconfirmed',
    publication: publication(r),
    limits: 'A signature can show that a statement is unchanged. It cannot prove the statement is true.'
  }
}

export type Version = {
  entry: string
  fields: Record<string, unknown>
  ownerHash?: string
  record: EvidenceBundle['records'][number]
}
// Always bind an exported row to its transaction, output and passport.
// Index order can differ from chain order, especially in older saved files.
export function versions(r: Result): Version[] {
  if (!r.bundle) return []
  try {
    const bundle = r.bundle
    if (bundle.subject !== r.subject || bundle.network !== r.network || bundle.records.length !== r.entries.length)
      throw Error()
    const records = new Map(
      bundle.records.map(record => {
        const tx = Transaction.fromBEEF(Utils.toArray(record.beef, 'base64'))
        const refs = findDppOutputs(tx),
          ref = refs[0]
        if (refs.length !== 1 || !ref || ref.outputIndex !== record.outputIndex || ref.state.passportId !== r.subject)
          throw Error()
        const { payloadPublic, payloadOwnerHash } = ref.state
        const entry = tx.id('hex') + ':' + ref.outputIndex
        const fields = JSON.parse(payloadPublic)
        if (!fields || Array.isArray(fields) || typeof fields !== 'object') throw Error()
        return [entry, { entry, fields, ownerHash: payloadOwnerHash || undefined, record }]
      })
    )
    if (records.size !== r.entries.length) throw Error()
    return r.entries.map(e => {
      const row = records.get(e.id + ':' + e.out)
      if (!row) throw Error()
      records.delete(row.entry)
      return row
    })
  } catch {
    return []
  }
}
function display(value: unknown, depth = 0): string {
  if (depth < 2 && Array.isArray(value) && value.length) {
    const text = value
      .slice(0, 12)
      .map(v => display(v, depth + 1))
      .join(' · ')
    return text.slice(0, 500) + (text.length > 500 || value.length > 12 ? '…' : '')
  }
  if (depth < 2 && value && typeof value === 'object' && Object.keys(value).length) {
    const pairs = Object.entries(value)
    const text = pairs
      .slice(0, 12)
      .map(([k, v]) => fieldTitle(k) + ' · ' + display(v, depth + 1))
      .join('  /  ')
    return text.slice(0, 500) + (text.length > 500 || pairs.length > 12 ? '…' : '')
  }
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  if (text === undefined) return 'Not recorded'
  const safe = text.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim()
  return safe.length > 500 ? safe.slice(0, 500) + '…' : safe || 'Empty'
}
function fieldTitle(key: string) {
  const name = display(key)
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/_/g, ' ')
  return name.charAt(0).toUpperCase() + name.slice(1)
}
export function fieldEvidence(rows: Pick<Version, 'entry' | 'fields'>[], index = rows.length - 1) {
  const current = rows[index]
  if (!current) return []
  return Object.entries(current.fields).map(([field, value]) => {
    let since = index
    const exact = JSON.stringify(value)
    while (
      since > 0 &&
      Object.hasOwn(rows[since - 1]!.fields, field) &&
      JSON.stringify(rows[since - 1]!.fields[field]) === exact
    )
      since--
    return { field, label: fieldTitle(field), value: display(value), since: since + 1, source: rows[since]!.entry }
  })
}
export function versionChanges(before: Version, after: Version) {
  const a = before.fields,
    b = after.fields
  const changes = []
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const old = Object.hasOwn(a, key) ? a[key] : undefined
    const next = Object.hasOwn(b, key) ? b[key] : undefined
    if (JSON.stringify(old) === JSON.stringify(next)) continue
    const from = display(old),
      to = display(next)
    changes.push({
      field: key,
      label: fieldTitle(key),
      from,
      to: from === to ? 'Value changed · see the full proof' : to
    })
  }
  if (before.ownerHash !== after.ownerHash)
    changes.push({
      field: '@owner',
      label: 'Encrypted file',
      from: before.ownerHash ? 'Previous fingerprint' : 'Not recorded',
      to: after.ownerHash ? 'New fingerprint' : 'Removed'
    })
  return changes
}
export function versionProof(r: Result, index: number): EvidenceBundle {
  const rows = versions(r)
  if (!r.bundle || !Number.isSafeInteger(index) || !rows[index])
    throw new EvidenceError('This version needs the original evidence file.')
  return {
    format: 'passcheck-1',
    subject: r.subject,
    network: r.network,
    policy: r.bundle.policy,
    records: rows.slice(0, index + 1).map(v => v.record)
  }
}
export async function replayVersion(r: Result, index: number, signal: AbortSignal) {
  const replay = await replayEvidence(versionProof(r, index), signal, undefined, [], 500)
  if (
    replay.entries.length !== index + 1 ||
    replay.entries.some((e, i) => e.id !== r.entries[i]?.id || e.out !== r.entries[i]?.out)
  )
    throw new EvidenceError('The selected version does not match the replayed history.')
  return replay
}
export function versionResult(r: Result, index: number, checked: Result) {
  const ok = (['actorSignatures', 'linkage', 'recordEncoding', 'subjectBinding'] as const).every(
    k => statusOf(checked, k) === 'pass'
  )
  const title =
    outcome(checked) === 'failed'
      ? 'Offline check failed'
      : ok
        ? 'Author signatures and links match'
        : 'Signature or history check incomplete'
  return (
    title +
    '. ' +
    (index + 1 < r.entries.length ? 'Later entries exist. ' : '') +
    'Offline replay cannot confirm publication or current status.'
  )
}
export const ownerFileLimit = 6_000_000
export function ownerFileMatch(r: Result, index: number, bytes: Uint8Array) {
  const digest = versions(r)[index]?.ownerHash
  if (!digest || !bytes.length || bytes.length > ownerFileLimit)
    throw new EvidenceError('Choose an encrypted file up to 6 MB for this version.')
  return verifyOwnerBlob(Array.from(bytes), digest)
}
export const fileMatchMessage = (matches: boolean) =>
  matches
    ? 'File matches the recorded fingerprint. Contents and permissions were not checked.'
    : 'File differs from the recorded fingerprint. Ask for the file for this version.'
