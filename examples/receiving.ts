import { identify, outcome, receivingPolicy, type Network, type Verifier } from '../packages/verifier-core'

type Delivery = {
  network: Network
  scannedLink: string
  // Independently sourced from the purchase order, never derived from the QR.
  expectedSubject: string
  printedCode: string
}

export async function inspectDelivery(client: Verifier, delivery: Delivery, signal?: AbortSignal) {
  const result = await client.verify(delivery.scannedLink, { network: delivery.network, signal })
  const id = identify(result.subject)
  const code = id.serial ?? id.lot
  const comparison =
    !code || !delivery.printedCode.trim() ? 'unchecked' : code === delivery.printedCode ? 'match' : 'mismatch'
  const decision = receivingPolicy.evaluate(result, comparison)
  const ordered = delivery.expectedSubject === result.subject
  return {
    next: ordered && decision.severity === 'passed' ? 'inspect-quantity' : 'hold',
    ordered,
    comparison,
    history: outcome(result),
    decision,
    // Preserve the full report for the caller. Do not send it to an analytics log.
    result
  }
}
