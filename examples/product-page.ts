import { parseInput, type Network } from '../packages/verifier-core'

// Configure the reader in your product template. Never take its origin from a label.
export function verificationLink(reader: string, publicLabel: string, network: Network) {
  const destination = new URL(reader)
  if (
    destination.protocol !== 'https:' ||
    destination.username ||
    destination.password ||
    destination.search ||
    destination.hash
  )
    throw Error('Use the HTTPS address of your reader.')
  if (network !== 'main' && network !== 'test') throw Error('Choose a supported network.')
  const id = parseInput(publicLabel).requested
  destination.hash = new URLSearchParams({ link: id, network }).toString()
  return destination.href
}
