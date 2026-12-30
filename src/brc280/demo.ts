import { Utils } from '@bsv/sdk'
import { trial } from './catalogue'
import { checkBranch, openProof, publicProof } from './passport'

export const experiments = [
  { label: 'Change the frame material', detail: 'Aluminium → Stainless' },
  { label: 'Hide the transfer hold', detail: 'Remove the last record' }
] as const
// Only operate on the bundled fictional bicycle. No issuer, wallet or network call.
export function runExperiment(index: number) {
  const { enrollment, proof } = trial
  const base = openProof(proof, [enrollment])
  if (!base.holds.length || base.history.length !== 2) throw Error('Sample unavailable')
  const txs = proof.branch.transactions.slice()
  if (index === 0) {
    const hex = (s: string) => Utils.toHex(Utils.toArray(s, 'utf8'))
    const original = txs[1]!
    const changed = original.replace(hex('Aluminium'), hex('Stainless'))
    if (original === changed) throw Error('Sample field unavailable')
    txs[1] = changed
  } else if (index === 1) txs.pop()
  else throw Error('Unsupported example')
  const modified = { ...proof.branch, transactions: txs }
  const result = checkBranch(enrollment, modified)
  const candidate = publicProof(enrollment, modified)
  let rejected = false
  try {
    openProof(candidate, [enrollment])
  } catch {
    rejected = true
  }
  if (!rejected || (!index && result.continuity !== 'broken')) throw Error('Unexpected verification result')
  return index === 0
    ? 'Change detected. The edited record failed verification. The original says Aluminium.'
    : 'Missing record detected. The shorter history differs from the approved copy. The transfer hold still applies.'
}
