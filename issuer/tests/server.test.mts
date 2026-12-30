import { createServer, request } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { application } from '../server.mts'
import { workspace } from '../workspace.mts'
import { inspectDraft } from '../../src/draft.ts'

test('operator APIs stay on loopback, public pages escape maker content, previews are portable', async () => {
  const w = await workspace({}, ':memory:')
  const server = createServer()
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const addr = server.address()
  assert.ok(addr && typeof addr !== 'string')
  const host = '127.0.0.1:' + addr.port
  const origin = 'http://' + host
  const call = (path: string, body?: any, headers = {}) =>
    new Promise<{ status: number; text: string }>((resolve, reject) => {
      const req = request(
        origin + path,
        { method: body ? 'POST' : 'GET', headers: { Origin: origin, 'Content-Type': 'application/json', ...headers } },
        res => {
          let text = ''
          res.setEncoding('utf8')
          res.on('data', chunk => (text += chunk))
          res.on('end', () => resolve({ status: res.statusCode!, text }))
        }
      )
      req.on('error', reject)
      req.end(body ? JSON.stringify(body) : undefined)
    })
  try {
    const draft = application(w, origin)
    server.on('request', draft)
    const product = {
      reference: '123456789',
      name: '<script>test</script>',
      category: 'Bag',
      material: 'Cotton',
      careNote: 'Hand wash',
      manufacturer: 'Studio',
      manufacturerContact: 'shop@example.org'
    }
    assert.equal((await call('/api/models', product, { Origin: 'https://other.invalid' })).status, 403)
    assert.equal((await call('/api/models', product, { 'Content-Type': 'text/plain' })).status, 403)
    assert.equal((await call('/api/workspace', undefined, { Host: 'other.invalid' })).status, 403)
    const model = await call('/api/models', product)
    assert.equal(model.status, 201)
    const create = { op: 'ISSUE', serial: '01', gtin: JSON.parse(model.text).gtin, requestId: 'first' }
    const issued = await call('/api/write', create)
    assert.equal(issued.status, 201)
    const { id } = JSON.parse(issued.text)
    assert.equal((await call('/api/write', { ...create, requestId: 'new' })).status, 409)
    const path = new URL(id).pathname
    assert.equal((await call('/api/evidence', { id: { $ne: null } })).status, 400)
    assert.equal((await call(path)).status, 404)
    const result = JSON.parse((await call('/api/check', { id })).text)
    assert.equal(result.printable, false)
    assert.match(result.svg, /^<svg/)
    const snapshots = JSON.parse((await call('/api/checks')).text)
    assert.equal(snapshots[0].tip, result.tip)
    assert.equal(snapshots[0].subject, id)
    for (const field of ['code', 'svg', 'printable']) assert.equal(field in snapshots[0], false)
    assert.deepEqual(JSON.parse((await call('/api/check', { id, summary: true })).text).checks, snapshots[0].checks)
    const evidence = JSON.parse((await call('/api/evidence', { id })).text)
    assert.deepEqual(Object.keys(evidence.records[0]).sort(), ['beef', 'outputIndex'])
    assert.equal((await call('/api/decision', { approve: true })).status, 409)
    server.off('request', draft)
    const record = await w.get(id)
    const live = { ...w, live: true, get: async () => record }
    assert.throws(() => application(live, origin))
    const token = 'dummy-access-for-routing-test-only'
    assert.throws(() => application(live, origin, token, { PUBLIC_VERIFIER_ORIGIN: 'http://unsafe.example' }))
    server.on('request', application(live, origin, token, { PUBLIC_VERIFIER_ORIGIN: 'https://verify.example' }))
    assert.equal((await call('/api/workspace')).status, 401)
    assert.equal((await call('/api/workspace', undefined, { Authorization: 'Bearer ' + token })).status, 200)
    const publicHeaders = { Host: w.host }
    assert.equal((await call('/api/workspace', undefined, publicHeaders)).status, 403)
    assert.equal((await call(path, undefined, publicHeaders)).status, 409)
    const pendingPage = await call(path, undefined, { ...publicHeaders, Accept: 'text/html' })
    assert.match(pendingPage.text, /This passport isn’t ready yet/)
    assert.match(pendingPage.text, /Check again/)
    const waiting = await call(path + '/proof', undefined, publicHeaders)
    assert.equal(waiting.status, 409)
    assert.equal(JSON.parse(waiting.text).code, 'PUBLICATION_PENDING')
    assert.doesNotMatch(waiting.text, /beef|walletReference|ownerTier|txid/)
    record.states[0]!.network = 'accepted'
    const page = await call(path, undefined, publicHeaders)
    assert.equal(page.status, 200)
    assert.match(page.text, /&lt;script&gt;/)
    assert.doesNotMatch(page.text, /<script>|Bearer|passcheck:\/\/check/)
    assert.match(page.text, /Test passport · Not for sale/)
    assert.match(page.text, /The full history isn’t ready/)
    assert.match(page.text, /<details><summary>Product journey/)
    assert.ok(page.text.indexOf('Check again') < page.text.indexOf('Verify in this browser'))
    assert.ok(page.text.includes('https://verify.example/#link=' + encodeURIComponent(id) + '&amp;network=test'))
    assert.match(page.text, /Verify in this browser/)
    const getPublic = (suffix: string) => call(path + suffix, undefined, publicHeaders)
    const pending = await getPublic('/proof')
    assert.equal(pending.status, 409)
    assert.equal(JSON.parse(pending.text).code, 'BLOCK_PROOF_PENDING')
    assert.equal(JSON.parse((await getPublic('/history')).text).lastPublishedVersion, 0)
    assert.match(page.text, /Check again/)
    assert.equal((await getPublic('/history?version=1&version=2')).status, 400)
    assert.equal((await getPublic('/proof?version=2')).status, 404)
    const ld = JSON.parse((await call(path, undefined, { ...publicHeaders, Accept: 'application/ld+json' })).text)
    assert.equal(ld['@id'], id)
    assert.equal(ld.subjectOf.version, 1)
    assert.equal(ld.subjectOf.encoding, undefined)
    record.states[0]!.proofPushed = true
    record.states[0]!.proof = { blockHeight: 5, merklePath: 'mock' }
    record.states[0]!.walletReference = 'private-wallet-reference'
    const history = await getPublic('/history')
    assert.equal(JSON.parse(history.text).entries[0].proofPublished, true)
    assert.equal(JSON.parse(history.text).code, 'PROOF_AVAILABLE')
    assert.equal(JSON.parse(history.text).lastPublishedVersion, 1)
    assert.doesNotMatch(history.text, /walletReference|ownerTier|private-wallet-reference|beef|acceptance/)
    const proof = await getPublic('/proof?version=1')
    assert.deepEqual(JSON.parse(proof.text), evidence)
    assert.doesNotMatch(proof.text, /walletReference|ownerTier|private-wallet-reference|acceptance/)
    assert.match((await getPublic('')).text, /Download public proof/)
    await assert.rejects(inspectDraft('PCD1:AAAA', new AbortController().signal))
  } finally {
    server.close()
    await w.close()
  }
})
