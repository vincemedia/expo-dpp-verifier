import assert from 'node:assert/strict'
import test from 'node:test'
import { connections, retryDelay, SourceError } from '../src/sources'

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
  const api = connections('main', controller.signal)
  assert.equal(await api.copy('a'.repeat(64)), 'abcd')
  const pending = connections('main', controller.signal).copy('b'.repeat(64))
  await new Promise(resolve => setTimeout(resolve, 60))
  controller.abort()
  await assert.rejects(pending, SourceError)
  assert.equal(fetch.mock.callCount(), 3)
})
