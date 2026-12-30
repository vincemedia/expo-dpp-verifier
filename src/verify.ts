import type { CopyCache } from './cache'
import { describeEvent } from './lifecycle'
import { Beef, Transaction, Utils } from '@bsv/sdk'
import {
  chainFromBeef,
  findDppOutputs,
  verifyPassportEvidence,
  type PublisherPolicy,
  type CheckStatus,
  type EvidenceCheckName,
  type EvidenceReport,
  type LatestStateObserver
} from '@bsv/dpp-protocol'
import { bindSubject, EvidenceError, parseInput, exactInput, SIGNED_SAMPLE, type Network } from './identity'
import { resolveIssuer, type TrustProvider, type TrustSource } from './directories'
import { validateProduct } from './trust'
import {
  type Connections,
  cancelled,
  connections,
  NotFound,
  PublicationPending,
  type Pending,
  sources
} from './sources'

export type Entry = {
  id: string
  out: number
  time: string
  op: string
  note?: string
  actor: string
  block?: number
  blockTime?: string
  copy: CheckStatus
}
export type EvidenceBundle = {
  format: 'passcheck-1'
  network: Network
  subject: string
  records: { beef: string; outputIndex: number }[]
  policy?: PublisherPolicy[]
}
export type Result = {
  bundle?: EvidenceBundle
  offline?: boolean
  pending?: Pending
  pinned?: boolean
  reusedCopies?: number
  trustSources?: TrustSource[]
  issuer?: string
  issuerRevoked?: boolean
  headers?: Record<string, string>

  network: Network
  exact: boolean
  requested: string
  subject: string
  name: string
  sample: boolean
  facts: [string, string][]
  entries: Entry[]
  report: EvidenceReport
  source: string
  policySource?: string
  policyVersion?: number
}
export type Preview = Pick<Result, 'name' | 'sample' | 'subject' | 'facts'> & { count: number }
export type Progress = (status: string, step: number, preview?: Preview) => void
export const core = ['actorSignatures', 'publisherSignatures', 'linkage', 'inclusion', 'copies'] as const
export type Finding = EvidenceCheckName | 'copies'
export function statusOf(result: Result, name: Finding): CheckStatus {
  if (name !== 'copies') return result.report.checks.find(c => c.name === name)?.status ?? 'unknown'
  if (result.entries.some(e => e.copy === 'fail')) return 'fail'
  return result.entries.length && result.entries.every(e => e.copy === 'pass') ? 'pass' : 'unknown'
}
export function outcome(r: Result) {
  const statuses = [...core, 'subjectBinding', 'recordEncoding'] as const
  if (r.report.checks.some(c => c.status === 'fail') || statusOf(r, 'copies') === 'fail') return 'failed'
  if (r.report.observations.latestState === 'superseded' || r.report.observations.latestState === 'conflicting')
    return 'review'
  if (r.pending) return 'partial'
  if (!statuses.every(k => statusOf(r, k) === 'pass')) return 'partial'
  return 'passed'
}
function object(text: string): Record<string, unknown> {
  try {
    const value = JSON.parse(text)
    if (value && typeof value === 'object' && !Array.isArray(value)) return value
  } catch {}
  return {}
}
const label = (v: unknown) =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ')
        .trim()
        .slice(0, 160)
    : ''
function product(text: string, sample: boolean) {
  const data = object(text)
  const name = label(data.modelName) || label(data.productName) || label(data.name) || 'Product passport'
  const facts: [string, string][] = []
  const fields = [
    ['category', 'Category'],
    ['brandName', 'Brand'],
    ['manufacturerName', 'Manufacturer'],
    ['manufacturer', 'Manufacturer'],
    ['manufacturerContact', 'Contact'],
    ['modelIdentifier', 'Model'],
    ['made', 'Made'],
    ['recycledContent', 'Recycled content', '%'],
    ['guarantee', 'Guarantee', ' months'],
    ['careNote', 'Care'],
    ['repairability', 'Repairability'],
    ['recyclability', 'Recyclability'],
    ['model', 'Model'],
    ['profile', 'Profile'],
    ['chemistry', 'Chemistry'],
    ['massKg', 'Mass', ' kg'],
    ['renewableShare', 'Renewable content', '%'],
    ['warrantyUntil', 'Warranty until']
  ] as const
  for (const field of fields) {
    const v = data[field[0]]
    if (facts.some(([k]) => k === field[1])) continue
    if ((typeof v === 'number' && Number.isFinite(v)) || label(v))
      facts.push([field[1], (typeof v === 'number' ? String(v) : label(v)) + (field[2] ?? '')])
  }
  if (Array.isArray(data.materials)) {
    const materials = data.materials
      .slice(0, 12)
      .map(m => label(m?.material))
      .filter(Boolean)
    if (materials.length) facts.push(['Materials', materials.join(', ')])
  }
  if (sample && data.carbonFootprint != null && label(data.carbonFootprint))
    facts.push(['Carbon footprint', label(data.carbonFootprint) + ' kg CO₂e/kWh'])
  return { name, facts }
}
function unpack(answer: unknown, limit: number) {
  const outputs = (answer as { outputs?: unknown })?.outputs
  if (!Array.isArray(outputs)) throw new EvidenceError('The index returned an unsupported evidence format.')
  if (outputs.length > limit) throw new EvidenceError('This history exceeds the ' + limit + '-entry limit.')
  const beef = new Beef()
  const subjects: string[] = []
  const ids = new Set<string>()
  try {
    for (const output of outputs) {
      const bytes = output?.beef
      if (!Array.isArray(bytes) || !bytes.length || bytes.some(b => !Number.isInteger(b) || b < 0 || b > 255))
        throw Error()
      const tx = Transaction.fromBEEF(bytes)
      if (tx.outputs[0]?.lockingScript.toHex().startsWith('00516d'))
        throw new EvidenceError(
          '1Color passport detected. Ask the issuer for an approved origin and public proof. This check cannot use the older format.'
        )
      const refs = findDppOutputs(tx)
      if (refs.length !== 1 || refs[0]!.outputIndex !== output.outputIndex || ids.has(tx.id('hex'))) throw Error()
      ids.add(tx.id('hex'))
      subjects.push(refs[0]!.state.passportId)
      beef.mergeBeef(bytes)
    }
  } catch (error) {
    if (error instanceof EvidenceError) throw error
    throw new EvidenceError(
      'These entries could not be decoded as distinct passport records. No match can be confirmed.',
      'INVALID_RECORD'
    )
  }
  return {
    beef,
    subjects,
    ids,
    records: outputs.map(o => ({ beef: Utils.toBase64(o.beef), outputIndex: o.outputIndex }))
  }
}
export async function verify(
  text: string,
  network: Network,
  signal: AbortSignal,
  progress: Progress = () => {},
  provider: Connections = connections(network, signal),
  {
    exact = false,
    previous,
    trustProviders = [],
    cache,
    maxEntries = 100,
    offline = false
  }: {
    exact?: boolean
    previous?: Result
    trustProviders?: TrustProvider[]
    cache?: CopyCache
    maxEntries?: number
    offline?: boolean
  } = {}
): Promise<Result> {
  if (!Number.isSafeInteger(maxEntries) || maxEntries < 1 || maxEntries > 500)
    throw RangeError('Choose an entry limit from 1 to 500')
  const input = exact ? exactInput(text) : parseInput(text)
  cancelled(signal)
  if (previous && (network !== previous.network || input.requested !== previous.requested || exact !== previous.exact))
    throw new EvidenceError('Check this report using its original network and identifier.')
  progress('Finding the passport', 0)
  // The network policy is public and independent of the scanned identifier.
  // Handle rejection even when lookup terminates before we need the policy.
  const policy = provider.policy().catch(() => undefined)
  const target = previous?.subject ?? input.exact
  const publication = target && !offline ? provider.publication?.(target).catch(() => undefined) : undefined
  let byKey = !target
  let found = unpack(await provider.lookup(target ? { passportId: target } : { gs1Key: input.key! }), maxEntries)
  cancelled(signal)
  if (!previous && !found.subjects.length && !byKey && input.discover && input.key) {
    progress('Looking up the product and serial numbers', 0)
    byKey = true
    found = unpack(await provider.lookup({ gs1Key: input.key }), maxEntries)
    cancelled(signal)
  }
  if (!found.subjects.length && (await publication)) {
    cancelled(signal)
    throw new PublicationPending('The issuer reports a pending update. Check again before relying on this passport.')
  }
  if (!found.subjects.length)
    throw new NotFound(
      'No matching record turned up. Check the link or scan the label again. Some products don’t have a supported passport.'
    )
  const subject = bindSubject(previous ? exactInput(previous.subject) : input, found.subjects, byKey)
  let chain: Transaction[]
  try {
    chain = chainFromBeef(found.beef, subject)
    if (
      chain.length !== found.ids.size ||
      chain.some(tx => !found.ids.has(tx.id('hex')) || findDppOutputs(tx).length !== 1)
    )
      throw Error()
  } catch {
    throw new EvidenceError(
      'The supplied entries do not form one complete history for this passport.',
      'PROOF_INCOMPLETE'
    )
  }
  if (
    previous &&
    previous.entries.some((entry, i) => {
      const tx = chain[i]
      return !tx || tx.id('hex') !== entry.id || findDppOutputs(tx)[0]!.outputIndex !== entry.out
    })
  )
    throw new EvidenceError(
      'The new history omits or changes an earlier entry. Your previous report is unchanged.',
      'HISTORY_MISMATCH'
    )
  // The transaction ID pins the signed record, but does not commit to its block proof.
  // Never silently replace a submitted inclusion path with a different one from the index.
  if (previous?.offline && previous.bundle) {
    const currentById = new Map(chain.map(tx => [tx.id('hex'), tx]))
    for (const row of previous.bundle.records) {
      const submitted = Transaction.fromBEEF(Utils.toArray(row.beef, 'base64'))
      if (!submitted.merklePath) continue
      const id = submitted.id('hex')
      const path = currentById.get(id)?.merklePath
      if (!path)
        throw new EvidenceError('The public index is missing this block proof. Try again later.', 'PROOF_INCOMPLETE')
      try {
        if (
          path.blockHeight === submitted.merklePath.blockHeight &&
          path.computeRoot(id) === submitted.merklePath.computeRoot(id)
        )
          continue
      } catch {
        /* Missing or inconsistent path nodes are never a match. */
      }
      throw new EvidenceError(
        'The file and public record disagree about the block proof. Ask for an updated file.',
        'HISTORY_MISMATCH'
      )
    }
  }
  const genesis = previous?.entries[0]
  cancelled(signal)
  const tip = chain[chain.length - 1]!
  const last = findDppOutputs(tip)[0]!
  const sample = network === 'main' && subject === SIGNED_SAMPLE
  const details = product(last.state.payloadPublic, sample)
  // Only release display fields after subject binding and continuity checks.
  // This preview never carries a verdict or becomes a saved report.
  progress('Checking the history', 1, { ...details, subject, sample, count: chain.length })
  const publisherPolicy = await policy
  cancelled(signal)
  const reused = new Set<string>()
  const cacheKey = (id: string) => network + ':' + (provider.used?.lookup ?? '') + ':' + id
  if (cache && !offline)
    for (const tx of chain.slice(0, -1)) {
      const id = tx.id('hex')
      if (cache.get(cacheKey(id)) === tx.toHex().toLowerCase()) reused.add(id)
    }
  const ids = chain.map(tx => tx.id('hex')).filter(id => !reused.has(id))
  const batches = new Map<number, ReturnType<NonNullable<Connections['copies']>>>()
  async function compare(tx: Transaction): Promise<CheckStatus> {
    const id = tx.id('hex')
    if (reused.has(id)) return 'pass'
    const start = Math.floor(ids.indexOf(id) / 20) * 20
    // Fetch the tip batch when checking for a spend, then reuse it in the
    // comparison pass. The tip is always requested again.
    if (provider.copies && ids.length - start > 1 && !batches.has(start))
      batches.set(start, provider.copies(ids.slice(start, start + 20)))
    const batch = await batches.get(start)
    cancelled(signal)
    const hex = batch ? batch.get(id) : await provider.copy(id)
    cancelled(signal)
    return hex == null ? 'unknown' : hex === tx.toHex().toLowerCase() ? 'pass' : 'fail'
  }
  let tipCopy: CheckStatus | undefined
  const observer: LatestStateObserver = {
    ...provider.observer,
    async observe(query) {
      if (query.tip?.txid !== tip.id('hex') || query.tip.outputIndex !== last.outputIndex)
        return { result: 'unavailable' }
      cancelled(signal)
      progress('Looking for newer updates', 2)
      const answer = await provider.observer.observe(query)
      cancelled(signal)
      progress('Comparing public records', 3)
      if (answer.result !== 'not-found' && answer.result !== 'unspent') return answer
      // Corroborate the exact transaction and output before interpreting a missing spend.
      tipCopy = await compare(tip)
      return { ...answer, result: tipCopy === 'pass' ? 'unspent' : 'unavailable' }
    }
  }
  const { issuer, sources: trustSources } = await resolveIssuer(
    network,
    subject,
    findDppOutputs(chain[0]!)[0]!.state.actorIdentityKey,
    trustProviders,
    signal,
    offline
  )
  cancelled(signal)
  const report = await verifyPassportEvidence(
    { tokenHistory: chain },
    {
      passportId: subject,
      source: byKey || previous ? 'established-binding' : 'request-context',
      ...(genesis && { expectedGenesisOutpoint: { txid: genesis.id, outputIndex: genesis.out } })
    },
    {
      policyId: 'bsva-public-' + network,
      publisherPolicy,
      payloadValidator: validateProduct,
      ...(issuer && { authority: { required: true, genesisIssuers: issuer.keys } }),
      chainTracker: provider.chainTracker,
      observers: [observer],
      managedAcceptance: { required: true }
    }
  )
  cancelled(signal)
  const entries: Entry[] = []
  for (const tx of chain) {
    const id = tx.id('hex')
    const { state, outputIndex } = findDppOutputs(tx)[0]!
    progress('Comparing public record ' + (entries.length + 1) + ' of ' + chain.length, 3)
    const copy = tx === tip && tipCopy ? tipCopy : await compare(tx)
    entries.push({
      id,
      out: outputIndex,
      time: state.timestamp,
      op: state.op,
      actor: state.actorIdentityKey,
      note: label(describeEvent(object(state.eventData))) || undefined,
      block: tx.merklePath?.blockHeight,
      blockTime:
        tx.merklePath && !offline && report.checks.some(c => c.name === 'inclusion' && c.status === 'pass')
          ? provider.blockTimes?.get(tx.merklePath.blockHeight)
          : undefined,
      copy
    })
  }
  cancelled(signal)
  let pending = subject === target ? await publication : undefined
  if (pending?.lastPublishedVersion) {
    const row = entries[pending.lastPublishedVersion - 1]
    if (!row || pending.lastPublishedRecord !== row.id + ':' + row.out || report.checks.some(c => c.status === 'fail'))
      pending = { code: pending.code }
  }
  cancelled(signal)
  if (cache && !offline && !report.checks.some(c => c.status === 'fail') && entries.every(e => e.copy === 'pass')) {
    for (const tx of chain.slice(0, -1)) {
      const id = tx.id('hex')
      if (!reused.has(id)) cache.remember(cacheKey(id), tx.toHex().toLowerCase())
    }
  }
  return {
    ...(pending && { pending }),
    reusedCopies: reused.size,
    network,
    exact,
    requested: input.requested,
    subject,
    sample,
    ...details,
    entries,
    report,
    source: provider.used?.lookup ?? sources[network].index,
    policySource: publisherPolicy ? provider.used?.policy : undefined,
    bundle: { format: 'passcheck-1', network, subject, records: found.records, policy: publisherPolicy?.chain },
    trustSources,
    issuer: issuer?.name,
    ...(issuer?.revoked && { issuerRevoked: true }),
    headers: Object.fromEntries(provider.coverage ?? []),
    policyVersion: publisherPolicy?.chain.at(-1)?.policyVersion
  }
}

// Replay only the signed material. Never trust a file's findings, operator keys,
// claimed header roots, external transaction copies, or spend observations.
export async function replayEvidence(
  data: unknown,
  signal: AbortSignal,
  progress?: Progress,
  trustProviders: TrustProvider[] = [],
  maxEntries = 100
) {
  const b = data as EvidenceBundle
  if (b?.format !== 'passcheck-1') throw new EvidenceError('Choose a Passcheck evidence file.', 'UNSUPPORTED_FORMAT')
  if (Array.isArray(b.records) && !b.records.length)
    throw new EvidenceError('This file has no records. Ask for the full proof.', 'PROOF_INCOMPLETE')
  if (!Number.isSafeInteger(maxEntries) || maxEntries < 1 || maxEntries > 500 || b.records?.length > maxEntries)
    throw new EvidenceError('Choose a file with up to ' + maxEntries + ' records.', 'LIMIT_EXCEEDED')
  if (!require('./validators.js').portable(b))
    throw new EvidenceError('Unexpected or invalid file fields. Ask for the original public proof.', 'INVALID_FILE')
  try {
    exactInput(b.subject)
  } catch {
    throw new EvidenceError('Invalid passport ID.', 'INVALID_FILE')
  }
  const outputs = b.records.map(row => {
    const bytes = Utils.toArray(row.beef, 'base64')
    if (Utils.toBase64(bytes) !== row.beef) throw new EvidenceError('This evidence file is damaged.', 'INVALID_RECORD')
    return { beef: bytes, outputIndex: row.outputIndex }
  })
  const result = await verify(
    b.subject,
    b.network,
    signal,
    progress,
    {
      lookup: async () => ({ outputs }),
      policy: async () =>
        b.policy ? { chain: b.policy, operatorIdentityKeys: sources[b.network].operators } : undefined,
      chainTracker: {
        async isValidRootForHeight() {
          throw new Error('Offline')
        },
        async currentHeight() {
          throw new Error('Offline')
        }
      },
      observer: { id: 'offline', kind: 'spend-status', observe: async () => ({ result: 'unavailable' }) },
      copy: async () => undefined
    },
    { exact: true, trustProviders, maxEntries, offline: true }
  )
  return { ...result, offline: true }
}
