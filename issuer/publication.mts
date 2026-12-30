import type { PassportRecord } from './.engine/src/store.js'
import { bundleFor } from './workspace.mts'
import { Problem } from './publishing.mts'

// Project from the public record only. Never serialize the operator journal,
// wallet references, encrypted owner data, acceptance or publishing credentials.
export function publicationView(record: PassportRecord, network: 'test' | 'main', requested: unknown) {
  const { passportId, states } = record
  if (requested !== undefined && (typeof requested !== 'string' || !/^[1-9][0-9]{0,8}$/.test(requested)))
    throw new Problem('Invalid passport version.', 400)
  const version = requested === undefined ? states.length : Number(requested)
  const state = states[version - 1]
  if (!state) throw new Problem('Unknown passport version.', 404)
  const prefix = states.slice(0, version)
  if (states.some(s => s.network !== 'accepted')) throw new Problem('Awaiting publication.', 409)
  const selected = { ...record, states: prefix }
  const product = JSON.parse(state.payloadPublic)
  const ready = prefix.every(s => s.proof != null && s.proofPushed === true)
  const gap = states.findIndex(s => !s.proof || !s.proofPushed)
  const lastPublishedVersion = gap === -1 ? states.length : gap
  const page = passportId + '?version=' + version
  const proof = passportId + '/proof?version=' + version
  const history = {
    subject: passportId,
    network,
    version,
    latestVersion: states.length,
    latestStatus: record.status,
    code: ready ? 'PROOF_AVAILABLE' : 'BLOCK_PROOF_PENDING',
    lastPublishedVersion,
    entries: prefix.map((s, i) => ({
      version: i + 1,
      record: s.txid + ':' + s.outputIndex,
      operation: s.op,
      recordedAt: s.timestamp,
      proofPublished: !!s.proof && s.proofPushed === true,
      blockHeight: s.proof?.blockHeight,
      page: passportId + '?version=' + (i + 1)
    }))
  }
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': passportId,
    gtin14: passportId.split('/')[4],
    serialNumber: product.serialNumber,
    name: product.name,
    manufacturer: { '@type': 'Organization', name: product.manufacturer },
    category: product.category,
    material: product.materials?.map((row: { material: string }) => row.material),
    subjectOf: {
      '@type': 'DigitalDocument',
      '@id': page,
      version,
      identifier: state.txid + ':' + state.outputIndex,
      ...(ready && { encoding: { '@type': 'MediaObject', encodingFormat: 'application/json', contentUrl: proof } })
    }
  }
  return {
    selected,
    version,
    latest: states.length,
    history,
    jsonLd,
    ready,
    proof,
    download() {
      if (!ready) throw new Problem('Block proof pending. Check again after publication.', 409)
      const result = bundleFor(selected, network)
      if (prefix.length > 100 || Buffer.byteLength(JSON.stringify(result)) > 6_000_000)
        throw new Problem('This version exceeds the portable proof limit.', 413)
      return result
    }
  }
}
