import assert from 'node:assert/strict'
import test from 'node:test'
import { connections, retryDelay, SourceError, transactionUrl } from '../src/sources'

test('journey links only open the correct network explorer for a transaction ID', () => {
  const id = 'ab'.repeat(32)
  assert.equal(transactionUrl('main', id), 'https://whatsonchain.com/tx/' + id)
  assert.equal(transactionUrl('test', id.toUpperCase()), 'https://test.whatsonchain.com/tx/' + id)
  for (const bad of ['', id.slice(1), id + '?redirect=x', 'https://example.com', 'x'.repeat(64)])
    assert.equal(transactionUrl('main', bad), undefined)
})

test('increase retry delays and respect a longer delay in either Retry-After format', () => {
  assert.equal(retryDelay(null, 0), 2500)
  assert.equal(retryDelay('invalid', 1), 5000)
  assert.equal(retryDelay('9', 1), 9000)
  assert.equal(retryDelay('Thu, 01 Jan 1970 00:00:12 GMT', 0, 1000), 11000)
})
test('a long rate limit leaves copies unchecked and stops the remaining explorer requests', async t => {
  const fetch = t.mock.method(
    globalThis,
    'fetch',
    async () => new Response('', { status: 429, headers: { 'Retry-After': '60' } })
  )
  const api = connections('main', new AbortController().signal)
  assert.equal(await api.copy('a'.repeat(64)), undefined)
  assert.equal(await api.copy('b'.repeat(64)), undefined)
  assert.equal(fetch.mock.callCount(), 1)
})
test('a transient rate limit can recover and cancellation stops pending retries', async t => {
  let n = 0
  const fetch = t.mock.method(globalThis, 'fetch', async () =>
    ++n === 2 ? new Response('abcd') : new Response('', { status: 429 })
  )
  const controller = new AbortController()
  const states: boolean[] = []
  const api = connections('main', controller.signal, waiting => states.push(waiting))
  assert.equal(await api.copy('a'.repeat(64)), 'abcd')
  assert.deepEqual(states, [true, false])
  const pending = connections('main', controller.signal).copy('b'.repeat(64))
  await new Promise(resolve => setTimeout(resolve, 60))
  controller.abort()
  await assert.rejects(pending, SourceError)
  assert.equal(fetch.mock.callCount(), 3)
})

test('batch copies bind by ID, reject ambiguity, cap request size and honour cancellation', async t => {
  const a = 'a'.repeat(64),
    b = 'b'.repeat(64)
  const one = { txid: a, hex: 'aB01' },
    two = { txid: b, hex: 'cd02' }
  let rows: unknown = [two, one]
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    assert.equal(url, 'https://api.whatsonchain.com/v1/bsv/test/txs/hex')
    assert.deepEqual(JSON.parse(String(init.body)), { txids: [a, b] })
    return Response.json(rows)
  })
  const load = () => connections('test', new AbortController().signal).copies([a, b])
  assert.deepEqual(
    await load(),
    new Map([
      [a, 'ab01'],
      [b, 'cd02']
    ])
  )
  rows = [one, { txid: b, hex: 'xyz' }]
  assert.deepEqual(await load(), new Map([[a, 'ab01']]))
  for (rows of [[one, one], [one, { ...two, txid: 'd'.repeat(64) }], null]) assert.equal((await load())?.size, 0)
  const controller = new AbortController()
  const api = connections('test', controller.signal)
  await assert.rejects(api.copies(Array(21).fill(a)))
  controller.abort()
  await assert.rejects(api.copies([a, b]), SourceError)
})
test('a header must identify the exact requested height as well as the Merkle root', async t => {
  const root = 'b'.repeat(64)
  for (const height of [undefined, 112, '111']) {
    const fetch = t.mock.method(
      globalThis,
      'fetch',
      async () => new Response(JSON.stringify({ height, merkleroot: root }))
    )
    await assert.rejects(
      connections('main', new AbortController().signal).chainTracker.isValidRootForHeight(root, 111),
      SourceError
    )
    fetch.mock.restore()
  }
})
test('a missing spend is not by itself a positive observation', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('Not Found', { status: 404 }))
  const result = await connections('main', new AbortController().signal).observer.observe({
    passportId: 'fixture',
    tip: { txid: 'a'.repeat(64), outputIndex: 0 }
  })
  assert.equal(result.result, 'not-found')
})
test('malformed policy metadata cannot reach a report', async t => {
  t.mock.method(globalThis, 'fetch', async () => new Response('[{"policyVersion":{}}]'))
  assert.equal(await connections('main', new AbortController().signal).policy(), undefined)
})

test('independent headers can corroborate, cover an outage, or disagree', async t => {
  const root = 'b'.repeat(64)
  for (const mode of ['both', 'outage', 'conflict']) {
    const fetch = t.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL) => {
      if (String(url).includes('chaintracks'))
        return Response.json({ status: 'success', value: { height: 120, merkleRoot: root } })
      if (mode === 'outage') throw Error('unavailable')
      return Response.json({ height: 120, merkleroot: mode === 'conflict' ? 'a'.repeat(64) : root })
    })
    const api = connections('test', new AbortController().signal)
    assert.equal(await api.chainTracker.isValidRootForHeight(root, 120), mode !== 'conflict')
    assert.equal(api.coverage.get(120), mode === 'outage' ? 'Chaintracks' : mode)
    fetch.mock.restore()
  }
})
