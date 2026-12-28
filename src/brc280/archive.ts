import { MerklePath, Transaction, Utils, type ChainTracker } from '@bsv/sdk'
import { canonicalJson } from '@bsv/dpp-protocol'
import { EvidenceError } from '../identity'
import { inventoryHash, openProof, type Enrollment, type PortableProof, type PrivateEvidence } from './passport'
import { digest } from './reference/record'
import { parseTransaction, inputPoint } from './reference/transaction'
import { generalFor } from './reference/general'

// Operator retention only. Never include these attachments in the public share sheet.
export type ArchiveFiles = {
  beef?: Record<string, string>
  bump?: Record<string, string>
  artefacts?: Record<string, string>
}
const invalid = (): never => {
  throw new EvidenceError('Invalid or incomplete evidence archive.')
}
export function archiveProof(e: Enrollment, proof: PortableProof, files: ArchiveFiles = {}) {
  const report = openProof(proof, [e])
  if (!report.history.length || report.refusal) invalid()
  const profile = generalFor(report.subject)
  const manifest = {
    format: 'passcheck-retention@1' as const,
    publicDigest: inventoryHash(proof.manifest),
    trustDigest: inventoryHash(e.trust),
    profile: { edition: profile.edition, digest: profile.manifestDigest },
    records: report.history.map((s, i) => ({
      outpoint: s.recordId,
      sources: parseTransaction(proof.branch.transactions[i]!).inputs.map(inputPoint),
      productDigest: digest(Utils.toArray(s.body.publicJSON, 'utf8')),
      request: s.body.requestId
    })),
    files: [] as { path: string; mediaType: string; sha256: string; size: number }[]
  }
  const known = new Map(
    report.history.map((state, i) => [state.recordId.split(':')[0]!, proof.branch.transactions[i]!])
  )
  if (
    !files ||
    typeof files !== 'object' ||
    Array.isArray(files) ||
    Object.keys(files).some(k => !['beef', 'bump', 'artefacts'].includes(k))
  )
    invalid()
  let bytes = 0
  for (const kind of ['beef', 'bump', 'artefacts'] as const) {
    const map = files[kind]
    if (map === undefined) continue
    if (!map || typeof map !== 'object' || Array.isArray(map) || Object.keys(map).length > 128) invalid()
    for (const id of Object.keys(map).sort()) {
      const raw = map[id]!
      if (
        !/^[a-f0-9]{64}$/.test(id) ||
        typeof raw !== 'string' ||
        (bytes += raw.length / 2) > 6_000_000 ||
        !/^(?:[0-9a-f]{2})+$/.test(raw)
      )
        invalid()
      const data = Utils.toArray(raw, 'hex')
      const sha256 = digest(data)
      if (kind === 'artefacts' ? sha256 !== id : !known.has(id)) invalid()
      if (kind === 'beef' && Transaction.fromBEEF(data).toHex() !== known.get(id)) invalid()
      if (kind === 'bump') {
        const path = MerklePath.fromHex(raw)
        if (path.toHex() !== raw || !path.path[0]?.some(leaf => leaf.hash === id)) invalid()
        path.computeRoot(id)
      }
      manifest.files.push({
        path: 'v1/' + kind + '/' + id,
        mediaType: 'application/octet-stream',
        size: data.length,
        sha256
      })
    }
  }
  return { manifest, proof, files }
}
export type EvidenceArchive = ReturnType<typeof archiveProof>
// Supply both digests and the header service independently. Inclusion says
// nothing about competing spends, eligibility to act or currency of this branch.
export async function restoreArchive(
  archive: EvidenceArchive,
  e: Enrollment,
  approvedDigest: string,
  headers?: ChainTracker,
  credentials?: PrivateEvidence
) {
  const { manifest, proof, files } = archive
  if (
    !files ||
    inventoryHash(manifest) !== approvedDigest ||
    canonicalJson(archive) !== canonicalJson(archiveProof(e, proof, files))
  )
    invalid()
  const report = openProof(proof, [e], credentials)
  const inclusion: Record<string, 'verified' | 'unknown' | 'failed'> = {}
  for (const row of report.history) {
    const id = row.recordId.split(':')[0]!
    const raw = files.bump?.[id]
    inclusion[id] = 'unknown'
    if (!raw || !headers) continue
    const path = MerklePath.fromHex(raw)
    const root = path.computeRoot(id)
    try {
      inclusion[id] = (await headers.isValidRootForHeight(root, path.blockHeight)) ? 'verified' : 'failed'
    } catch {
      /* no independent answer */
    }
  }
  return { report, inclusion }
}
