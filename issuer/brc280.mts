import { randomBytes, randomUUID } from 'node:crypto'
import { LockingScript, P2PKH, PrivateKey, ProtoWallet, Transaction, UnlockingScript } from '@bsv/sdk'
import { OneColor } from '@bsv/templates'
import { canonicalJson } from '@bsv/dpp-protocol'
import {
  type Enrollment,
  type PublicBranch,
  type PrivateEvidence,
  type GeneralExpectations,
  checkBranch,
  inventoryHash,
  publicProof,
  openProof,
  FUNDED_FORMAT
} from '../src/brc280/passport.ts'
import { generalItem, generalFor } from '../src/brc280/reference/general.ts'
import { inspectProposal } from '../src/brc280/reference/reader.ts'
import { priceLayout } from '../src/brc280/reference/funding.ts'
import { livePayload, parseTransaction } from '../src/brc280/reference/transaction.ts'
import {
  actorProof,
  publisherProof,
  PROCESSOR,
  processors,
  PROTOCOL,
  digest,
  utc,
  type Body,
  type Proof
} from '../src/brc280/reference/record.ts'
import { Problem } from './publishing.mts'
import type { workspace } from './workspace.mts'

// A preflight for an operator's wallet. No signing capability or broadcast.
// Consent and current unspent status remain independent wallet responsibilities.
export function reviewTransition(
  unsigned: string,
  e: Enrollment,
  branch: PublicBranch,
  credentials: PrivateEvidence = {},
  now = new Date().toISOString()
) {
  const prior = checkBranch(e, branch, credentials)
  if (prior.continuity !== 'verified' || prior.firstGap || !prior.lastVerified) throw new Error('incomplete-history')
  const result = inspectProposal(
    unsigned,
    branch.transactions,
    { ...e.trust, fundingTransactions: branch.fundingTransactions, delegationEvidence: credentials.delegationEvidence },
    generalFor(e.trust.subject),
    new Map(Object.entries(credentials.acceptances ?? {})),
    { now }
  )
  const { body } = result
  if (body.format !== e.edition || result.dependency) throw new Error('unsupported-proposal')
  if (!utc(now) || now < body.timestamp || now >= body.expiresAt) throw new Error('outside-review-window')
  return result
}

// A fictitious outpoint and fresh identities keep rehearsals isolated from every configured wallet.
async function issuePractice(product: Record<string, unknown>) {
  const signer = new ProtoWallet(PrivateKey.fromRandom()),
    publisherWallet = new ProtoWallet(PrivateKey.fromRandom())
  const issuer = (await signer.getPublicKey({ identityKey: true })).publicKey
  const publisher = (await publisherWallet.getPublicKey({ identityKey: true })).publicKey
  const fundingKey = PrivateKey.fromRandom(),
    holder = PrivateKey.fromRandom()
  const p2pkh = new P2PKH(),
    lock = p2pkh.lock(fundingKey.toPublicKey().toHash())
  const holderHash = holder.toPublicKey().toHash() as number[]
  const destinationScript = p2pkh.lock(holderHash).toHex()
  const parent = new Transaction()
  parent.addInput({
    sourceTXID: randomBytes(32).toString('hex'),
    sourceOutputIndex: 0,
    unlockingScript: new UnlockingScript()
  })
  parent.addOutput({ satoshis: 1000, lockingScript: lock })
  const passportId = 'https://trial.passcheck.invalid/passport/' + randomUUID()
  const subject = generalItem.subjectOf(product)
  if (!subject) throw new Problem('A General item requires a model and a serial number.')
  const requestId = randomUUID(),
    terms = { miningFee: { satoshis: 1, bytes: 1000 }, changeScript: lock.toHex() }
  const trust: GeneralExpectations = {
    assetId: '',
    passportId,
    subject,
    issuer,
    publisher,
    funding: { outpoint: parent.id('hex') + ':0', satoshis: 1000, lockingScript: lock.toHex() },
    destinations: { [issuer]: destinationScript },
    feeLimitSatoshis: 100,
    feeTerms: { [requestId]: terms }
  }
  const body: Body = {
    format: FUNDED_FORMAT,
    network: 'test',
    profileUri: PROCESSOR,
    req: processors[FUNDED_FORMAT],
    passportId,
    subject,
    profile: 'general@2',
    profileDigest: generalItem.manifestDigest,
    publicJSON: canonicalJson(product),
    protectedDigest: digest([]),
    issuer,
    actor: issuer,
    publisher,
    controller: issuer,
    op: 'ISSUE',
    status: 'active',
    requestId,
    nonce: randomBytes(32).toString('hex'),
    timestamp: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 300000).toISOString(),
    units: 1,
    outputIndex: 0,
    carrierSatoshis: 1,
    destinationScript,
    feeLimitSatoshis: 100
  }
  async function sign(wallet: ProtoWallet, proof: Proof) {
    return Uint8Array.from(
      (await wallet.createSignature({ ...proof, protocolID: PROTOCOL, counterparty: 'anyone' })).signature
    )
  }
  const actorSignature = await sign(signer, actorProof(body))
  const publisherSignature = await sign(publisherWallet, publisherProof(body, actorSignature))
  const tx = new Transaction()
  tx.addInput({
    sourceTXID: parent.id('hex'),
    sourceTransaction: parent,
    sourceOutputIndex: 0,
    unlockingScript: new UnlockingScript()
  })
  tx.addOutput({
    satoshis: 1,
    lockingScript: LockingScript.fromHex(
      new OneColor().lock(null, 1n, holderHash, livePayload({ body, actorSignature, publisherSignature })).toHex()
    )
  })
  // The mobile reader and Studio have independent SDK installations. Only wire bytes cross this boundary.
  const price = priceLayout(parseTransaction(tx.toHex()), [trust.funding], terms, trust.feeLimitSatoshis)
  tx.addOutput({ satoshis: price.changeSatoshis, lockingScript: lock })
  inspectProposal(tx.toHex(), [], trust, generalItem, new Map())
  tx.inputs[0].unlockingScriptTemplate = p2pkh.unlock(fundingKey)
  await tx.sign()
  trust.assetId = tx.id('hex') + '_0'
  const enrollment: Enrollment = { network: 'test', edition: FUNDED_FORMAT, trust }
  const proof = publicProof(enrollment, { transactions: [tx.toHex()] })
  enrollment.inventoryDigest = inventoryHash(proof.manifest)
  if (openProof(proof, [enrollment]).continuity !== 'verified') throw new Error('Practice issuance failed verification')
  return { enrollment, proof }
}
export async function practiceSnapshot(w: Awaited<ReturnType<typeof workspace>>, id: string, expected: string) {
  if (w.live) throw new Problem('Only available in a local practice workspace.', 403)
  const record = await w.get(id),
    tip = record.states.at(-1)!
  if (record.status === 'retired' || tip.txid !== expected || tip.network !== 'dry-run')
    throw new Problem('Select a current practice draft.', 409)
  const key = 'brc280:' + tip.txid
  type Snapshot = Awaited<ReturnType<typeof issuePractice>>
  const existing = await w.records.get<Snapshot>(key)
  if (existing) return existing
  const product = JSON.parse(tip.payloadPublic)
  product.modelIdentifier ||= record.passportId.split('/')[4]
  const result = await issuePractice(product)
  if ((await w.get(id)).states.at(-1)?.txid !== expected) throw new Problem('Draft changed. Open it again.', 409)
  await w.records.save(key, result, true)
  return (await w.records.get<Snapshot>(key))!
}
