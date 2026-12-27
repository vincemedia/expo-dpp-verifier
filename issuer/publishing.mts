import { randomUUID } from 'node:crypto'
import type { Built } from './.engine/src/wallet.js'
import { setTimeout as pause } from 'node:timers/promises'

export class Problem extends Error {
  constructor(
    message: string,
    public status = 400
  ) {
    super(message)
  }
}

const broadcaster = {
  test: 'https://arcade-v2-testnet-us-1.bsvblockchain.tech',
  main: 'https://arcade-us-1.bsvblockchain.tech'
}
type Network = keyof typeof broadcaster
const accepted = new Set(['SEEN_ON_NETWORK', 'SEEN_MULTIPLE_NODES', 'STUMP_PROCESSING', 'MINED', 'IMMUTABLE'])
export function seen(txid: string, result: any) {
  return (
    result?.txid === txid &&
    accepted.has(result.txStatus) &&
    (result.competingTxs == null || (Array.isArray(result.competingTxs) && result.competingTxs.length === 0))
  )
}
export async function observed(network: Network, txid: string) {
  const res = await fetch(broadcaster[network] + '/tx/' + txid, {
    redirect: 'error',
    signal: AbortSignal.timeout(6000)
  })
  return res.ok && seen(txid, await res.json())
}
export async function policy(network: Network) {
  const res = await fetch(broadcaster[network] + '/policy', { redirect: 'error', signal: AbortSignal.timeout(7000) })
  if (!res.ok) throw new Problem('The network fee is unavailable. Try again later.', 503)
  const { satoshis, bytes } = (await res.json()).policy.miningFee
  if (!Number.isSafeInteger(satoshis) || !Number.isSafeInteger(bytes) || satoshis <= 0 || bytes <= 0)
    throw new Problem('Invalid network fee.', 503)
  return { satoshis, bytes }
}

// The operator must approve one immutable transaction. The wallet may only post
// that transaction during this invocation of sendWith, never unrelated entries.
let consent: { network: Network; transaction: Built } | undefined
export async function approvedSend(network: Network, transaction: Built, send: () => Promise<string>) {
  if (consent) throw new Problem('A publication is already in progress.', 409)
  consent = { network, transaction }
  try {
    await send()
    return (await observed(network, transaction.txid)) ? 'accepted' : 'unanswered'
  } catch {
    return 'unanswered'
  } finally {
    consent = undefined
  }
}
export async function postApproved(_beef: unknown, ids: string[]) {
  const active = consent
  if (!active || ids.length !== 1 || ids[0] !== active.transaction.txid) throw Error('Missing publication approval')
  const {
    network,
    transaction: { tx, txid }
  } = active
  if (tx.id('hex') !== txid) throw Error('Transaction changed')
  const body = tx.inputs.every(i => i.sourceTransaction) ? tx.toHexEF() : tx.toHex()
  try {
    await fetch(broadcaster[network] + '/tx', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(10000)
    })
  } catch {
    /* A lost response is ambiguous. Check the original ID. */
  }
  let ok = false
  for (let i = 0; i < 5; i++) {
    if (i) await pause(2000)
    if (await observed(network, txid).catch(() => false)) {
      ok = true
      break
    }
  }
  const status = ok ? 'success' : 'error'
  return [{ name: 'BSV Broadcaster', status, txidResults: [{ txid, status, serviceError: !ok }] }]
}

export function quotation(built: Built, rate: { satoshis: number; bytes: number }, remaining: number) {
  const tx = built.tx
  const bytes = tx.toBinary().length
  const fee = tx.getFee()
  const outputs = tx.outputs.map((output, index) => ({
    amount: output.satoshis,
    script: output.lockingScript.toHex(),
    index
  }))
  const floor = Math.ceil((bytes * rate.satoshis) / rate.bytes)
  if (
    !Number.isSafeInteger(fee) ||
    fee < floor ||
    fee + 1 > remaining ||
    outputs[0]?.amount !== 1 ||
    outputs.length > 2
  )
    throw new Problem('Wallet fee or output is outside the configured budget. No transaction sent.')
  return {
    txid: built.txid,
    fee,
    bytes,
    outputs,
    total: fee + outputs.reduce((s, o) => s + o.amount!, 0),
    id: randomUUID()
  }
}
