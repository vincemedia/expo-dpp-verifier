import { parseInput, type Network } from '../src/identity'
import { issuerFor } from '../src/trust'
import { outcome, verify } from '../src/verify'

export type Request = { network: Network; subject: string; name: string; key: string; firstTransaction: string }
export function parseReview(value: unknown): Request {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Choose a Studio review request.')
  const { network, subject, name, key, firstTransaction } = value as Request
  if (
    !['main', 'test'].includes(network) ||
    typeof subject !== 'string' ||
    typeof firstTransaction !== 'string' ||
    !/^[a-f0-9]{64}$/.test(firstTransaction) ||
    typeof key !== 'string' ||
    typeof name !== 'string' ||
    name.trim() !== name
  )
    throw Error('Incomplete Studio review request.')
  const id = parseInput(subject)
  if (
    !subject.startsWith('https://') ||
    id.exact !== subject ||
    !id.gtin ||
    !id.serial ||
    subject !== new URL(subject).origin + '/01/' + id.gtin + '/21/' + id.serial ||
    !/^[a-zA-Z0-9._-]{1,20}$/.test(id.serial)
  )
    throw Error('Use an exact HTTPS Studio item identifier.')
  const grant = { network, subject, name, key }
  // Reuse the reader's validation and overlap rules. No other request fields
  // (including origin, GTIN, policies or revocations) can become a grant.
  const current = issuerFor(network, subject, undefined, key)
  if (current?.revoked || (current && current.name !== name)) throw Error('Resolve the existing issuer policy first.')
  issuerFor(network, subject, JSON.stringify([grant]), key)
  return { ...grant, firstTransaction }
}
export async function reviewIssuer(value: unknown, signal: AbortSignal, run = verify) {
  const { network, subject, name, key, firstTransaction } = parseReview(value)
  const r = await run(subject, network, signal, undefined, undefined, { exact: true })
  const first = r.entries[0]
  if (
    r.offline ||
    r.network !== network ||
    r.subject !== subject ||
    first?.id !== firstTransaction ||
    first.actor !== key ||
    first.op !== 'ISSUE'
  )
    throw Error('The request does not match the first published entry.')
  if (
    outcome(r) !== 'passed' ||
    r.report.observations.latestState !== 'observed' ||
    r.entries.at(-1)?.op === 'RETIRE' ||
    r.issuerRevoked
  )
    throw Error('A current, active passport with passing history checks is required.')
  return { network, subject, name, key }
}
