import { Utils } from '@bsv/sdk'
import { canonicalJson } from '@bsv/dpp-protocol'
import { EvidenceError } from '../identity'
import {
  readGeneralPassport,
  validExpectations,
  verifyDirectIssueOrigin,
  type GeneralExpectations,
  type RecipientAcceptance,
  type DelegationEvidence,
  type FundingTransactions
} from './reference/index'
import { digest, FUNDED_FORMAT, processors, type Format } from './reference/record'
import type { Reading } from './reference/reader'
import { verifyObservations, type Observation, type Appointment } from './observations'

export type Edition = Format
// Supplied by the integrator through an independent channel, never by a QR or imported proof.
export type Enrollment = {
  network: 'test'
  edition: Edition
  trust: GeneralExpectations
  inventoryDigest?: string
  observers?: Appointment[]
}
export type PublicBranch = {
  transactions: string[]
  fundingTransactions?: FundingTransactions
  confirmation?: string
  observations?: Observation[]
}
export type PrivateEvidence = {
  acceptances?: Record<string, RecipientAcceptance>
  delegationEvidence?: DelegationEvidence
}
export const proofFormat = 'passcheck-1color@1'
const reject = (reason: string): never => {
  throw new EvidenceError(reason)
}
export const unsupported = 'This passport uses a different edition. Ask the issuer for a supported reader.'
export function validateEnrollment(config: Enrollment) {
  if (config?.network !== 'test' || !Object.hasOwn(processors, config.edition)) reject(unsupported)
  if (!validExpectations(config.trust) || !/^(item|model):/.test(config.trust.subject))
    reject('Invalid General passport configuration.')
}
function bounded(x: PublicBranch) {
  const txs = x.transactions
  const parents = Object.entries(x.fundingTransactions ?? {})
  if (
    !Array.isArray(txs) ||
    txs.length > 64 ||
    (x.confirmation !== undefined &&
      (typeof x.confirmation !== 'string' || !/^(?:[0-9a-f]{2}){1,72}$/.test(x.confirmation))) ||
    (x.fundingTransactions !== undefined &&
      (!x.fundingTransactions || typeof x.fundingTransactions !== 'object' || Array.isArray(x.fundingTransactions))) ||
    parents.length > 128 ||
    parents.some(([id]) => !/^[0-9a-f]{64}$/.test(id)) ||
    [...txs, ...parents.map(([, raw]) => raw)].some(
      raw => typeof raw !== 'string' || raw.length > 131072 || !/^(?:[0-9a-f]{2})+$/.test(raw)
    ) ||
    (x.observations !== undefined &&
      (!Array.isArray(x.observations) ||
        x.observations.length > 64 ||
        x.observations.some(
          o =>
            !o ||
            Object.keys(o).sort().join() !== 'signature,statement' ||
            typeof o.signature !== 'string' ||
            !o.statement ||
            Object.keys(o.statement).sort().join() !==
              'assetId,conclusion,format,kind,network,note,observedAt,observer,passportId,recordDigest,recordId,signedAt,subject' ||
            Object.values(o.statement).some(v => typeof v !== 'string' || v.length > 2048)
        )))
  )
    reject('Invalid or oversized passport history.')
}
export function checkBranch(enrollment: Enrollment, branch: PublicBranch, privateEvidence: PrivateEvidence = {}) {
  validateEnrollment(enrollment)
  bounded(branch)
  const { trust, edition } = enrollment
  const { transactions, confirmation, fundingTransactions } = branch
  const { acceptances, delegationEvidence } = privateEvidence
  const result = readGeneralPassport(transactions, trust, acceptances, delegationEvidence, fundingTransactions)
  if (result.history[0] && result.history[0].body.format !== edition) reject(unsupported)
  if (confirmation !== undefined && result.history.length) {
    try {
      verifyDirectIssueOrigin(transactions[0]!, trust, confirmation, fundingTransactions)
    } catch {
      reject('The issuer confirmation conflicts with the passport origin.')
    }
  }
  const { history, checks, continuity, refusal } = result
  if (
    refusal &&
    ['unsupported-format', 'untrusted-edition', 'wrong-processor', 'format-changed'].includes(refusal) &&
    !history.length
  )
    reject(unsupported)
  const last = history.at(-1)
  const gap = checks.findIndex(c => c.refusal || c.acceptance === 'undisclosed')
  const linked = history.findIndex(s => s.link)
  const stop = [gap, linked].filter(i => i >= 0).sort((a, b) => a - b)[0] ?? history.length
  const firstGap =
    stop < history.length || refusal
      ? {
          position: stop + 1,
          reason: checks[stop]?.refusal ?? (history[stop]?.link ? 'linked-history-required' : 'private-receipt-missing')
        }
      : undefined
  const observations = verifyObservations(history, enrollment, branch.observations ?? [])
  return {
    kind: 'brc280' as const,
    edition,
    network: 'test' as const,
    assetId: trust.assetId,
    passportId: trust.passportId,
    subject: trust.subject,
    continuity,
    refusal,
    firstGap,
    lastVerified: history[stop - 1]?.recordId,
    lastPublic: last?.recordId,
    status: last?.body.status ?? 'unknown',
    holds: last?.holds ?? [],
    findings: last?.findings ?? [],
    product: last ? (JSON.parse(last.body.publicJSON) as Record<string, unknown>) : undefined,
    roles: last
      ? {
          issuer: last.body.issuer,
          publisher: last.body.publisher,
          controller: last.body.controller,
          custodian: last.body.custodian
        }
      : undefined,
    observedSpends: checks.flatMap(c => (c.spent ? [{ outpoint: c.spent, transaction: c.txid, effect: c.token }] : [])),
    settlement: result.settlement,
    spendability: result.spendability,
    access: result.access,
    observations,
    history,
    checks
  }
}
export type BranchReport = ReturnType<typeof checkBranch>

export function adviceFor(r: Pick<BranchReport, 'continuity' | 'status' | 'roles' | 'observations'>) {
  if (r.continuity === 'broken')
    return ['History broken', 'Stop here. Ask the issuer to explain the first failed record.'] as const
  if (r.status === 'invalid')
    return ['Passport disputed', 'Ask the issuer to resolve the open finding before accepting this item.'] as const
  if (r.status === 'archived') return ['Passport retired', 'Ask the supplier for a current passport.'] as const
  if (r.status === 'inactive')
    return [
      'Transfer on hold',
      'Ask whoever placed the hold for a signed release. A repair alone cannot lift it.'
    ] as const
  if (r.continuity !== 'verified')
    return ['Evidence incomplete', 'Ask for the missing evidence before accepting this item.'] as const
  if (r.roles?.custodian)
    return [
      'Managed custody',
      'The custodian holds the spending key. Check the exit conditions before handover.'
    ] as const
  if (r.observations.some(o => o.result === 'verified' && o.conclusion === 'failed'))
    return ['Inspection failed', 'Review the inspection with the supplier.'] as const
  return [
    'Active at last record',
    'Compare the label. This history cannot confirm current control or whether the token is unspent.'
  ] as const
}
export function inventoryHash(value: unknown) {
  return digest(Utils.toArray(canonicalJson(value), 'utf8'))
}
function inventory(branch: PublicBranch) {
  bounded(branch)
  const entries: { path: string; mediaType: string; size: number; sha256: string }[] = []
  function file(path: string, raw: string, mediaType = 'application/octet-stream') {
    const bytes = Utils.toArray(raw, mediaType === 'application/json' ? 'utf8' : 'hex')
    entries.push({ path, mediaType, size: bytes.length, sha256: digest(bytes) })
  }
  branch.transactions.forEach((tx, i) => file('v1/records/' + i + '.tx', tx))
  for (const id of Object.keys(branch.fundingTransactions ?? {}).sort())
    file('v1/parents/' + id + '.tx', branch.fundingTransactions![id]!)
  if (branch.confirmation) file('v1/origin.der', branch.confirmation)
  if (branch.observations) file('v1/observations.json', canonicalJson(branch.observations), 'application/json')
  return entries
}
export function publicProof(enrollment: Enrollment, source: PublicBranch) {
  validateEnrollment(enrollment)
  const { transactions, fundingTransactions, confirmation, observations } = source
  // Whitelist the public fields. The caller may also be holding private receipts.
  const branch: PublicBranch = {
    transactions,
    ...(fundingTransactions && { fundingTransactions }),
    ...(confirmation !== undefined && { confirmation }),
    ...(observations && { observations })
  }
  const { assetId, passportId, subject } = enrollment.trust
  const manifest = {
    format: proofFormat,
    network: enrollment.network,
    edition: enrollment.edition,
    assetId,
    passportId,
    subject,
    files: inventory(branch)
  }
  return { format: proofFormat, manifest, branch }
}
export type PortableProof = ReturnType<typeof publicProof>
export function openProof(data: unknown, registry: readonly Enrollment[], credentials?: PrivateEvidence) {
  const proof = data as PortableProof
  if (proof?.format !== proofFormat || !proof.manifest || !proof.branch) reject(unsupported)
  const matches = registry.filter(e => e.trust.passportId === proof.manifest.passportId)
  if (matches.length !== 1) reject('No unique trusted origin for this passport. Ask your organisation to enrol it.')
  const enrollment = matches[0]!
  const expected = publicProof(enrollment, proof.branch)
  if (
    canonicalJson(data) !== canonicalJson(expected) ||
    !enrollment.inventoryDigest ||
    enrollment.inventoryDigest !== inventoryHash(expected.manifest)
  )
    reject('This evidence does not match the approved inventory.')
  return checkBranch(enrollment, expected.branch, credentials)
}
export { FUNDED_FORMAT }
export type { GeneralExpectations, Reading }
