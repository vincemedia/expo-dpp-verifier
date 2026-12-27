import assert from 'node:assert/strict'
import test from 'node:test'
import { PrivateKey } from '@bsv/sdk'
import { resolveIssuer, signedDirectory } from '../src/directories'
import { SIGNED_SAMPLE } from '../src/identity'
const signer = PrivateKey.fromRandom()
const key = signer.toPublicKey().toString()
const pin = { id: 'makers', signer: key, url: 'https://example.org/directory' }
const grant = { network: 'main', subject: SIGNED_SAMPLE, key, name: 'Maker' }
const signal = new AbortController().signal
function issue(version = 1, records: unknown[] = [grant], expires = 60000) {
  const payload = JSON.stringify({
    format: 'passcheck-directory-1',
    source: 'makers',
    version,
    records,
    issuedAt: new Date(Date.now() - 10000).toISOString(),
    expiresAt: new Date(Date.now() + expires).toISOString()
  })
  return JSON.stringify({ payload, signature: signer.sign(payload).toDER('hex') })
}
test('pinned manifests reject tampering, equivocation, expiry and rollback across restarts', async t => {
  let saved: string | null = null
  const store = {
    getItem: async () => saved,
    setItem: async (_: string, s: string) => {
      saved = s
    }
  }
  let raw = issue(2)
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(raw))
  const p = signedDirectory(pin, store)
  assert.equal((await p.load(signal, false)).version, 2)
  assert.equal((await signedDirectory(pin, store).load(signal, true)).cached, true)
  assert.equal(request.mock.callCount(), 1)
  for (const body of [
    issue(3).replace('Maker', 'Attacker'),
    issue(1),
    issue(2, []),
    issue(3, [], -1),
    issue(3, [{}])
  ]) {
    raw = body
    await assert.rejects(signedDirectory(pin, store).load(signal, false))
  }
  assert.equal((await p.load(signal, true)).version, 2)
  await assert.rejects(signedDirectory({ ...pin, minimumVersion: 3 }, store).load(signal, true))
})
test('unavailable directories cannot grant, revocations override other sources and disagreements fail closed', async () => {
  const provider = (records: unknown[]) => ({
    id: 'local',
    load: async () => ({ records, version: 1, expiresAt: new Date(Date.now() + 50000).toISOString(), cached: false })
  })
  const a = provider([grant])
  const down = {
    id: 'offline',
    load: async () => {
      throw Error()
    }
  }
  const resolve = (others: Parameters<typeof resolveIssuer>[3]) =>
    resolveIssuer('main', SIGNED_SAMPLE, key, [a, ...others], signal)
  assert.equal((await resolve([])).issuer?.name, 'Maker')
  assert.equal((await resolve([down])).issuer, undefined)
  assert.equal((await resolve([down, provider([{ network: 'main', key, revoked: true }])])).issuer?.revoked, true)
  await assert.rejects(resolve([provider([{ ...grant, name: 'Other' }])]), /Ambiguous/)
})
