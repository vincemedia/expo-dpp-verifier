import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SAMPLE, SIGNED_SAMPLE } from '../src/identity'
import { verificationLink } from '../examples/product-page'
import { draftBatch } from '../examples/catalogue'
test('a product link opens a fixed reader path with just the public label and network', () => {
  const base = 'https://verify.example/reader/'
  const url = new URL(verificationLink(base, SAMPLE + '?private=123#tracking', 'test'))
  assert.equal(url.origin + url.pathname, base)
  assert.deepEqual(Object.fromEntries(new URLSearchParams(url.hash.slice(1))), { link: SAMPLE, network: 'test' })
  assert.throws(() => verificationLink('http://verify.example', SIGNED_SAMPLE, 'main'))
  assert.throws(() => verificationLink(base, 'https://unrelated.example', 'main'))
})
test('the example catalogue keeps serials intact and drops internal fields', () => {
  const item = {
    reference: '223456789',
    name: 'Jacket',
    category: 'Clothing',
    material: 'Cotton',
    careNote: 'Wash cold',
    serial: '0001',
    internalBin: 'R14',
    cost: 'private'
  }
  const [row] = draftBatch([item])
  assert.equal(row!.serial, '0001')
  assert.ok(!('cost' in row!) && !('internalBin' in row!))
})
