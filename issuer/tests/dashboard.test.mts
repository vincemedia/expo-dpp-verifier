import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canPrint, findings } from '../public/dashboard.js'

const items = [
  { id: 'one', tip: 'a', status: 'indexed' },
  { id: 'two', tip: 'b', status: 'indexed' }
]
const results = items.map(i => ({
  subject: i.id,
  tip: i.tip,
  ok: true,
  printable: true,
  publicCheck: 'passed',
  svg: '<svg/>'
}))
const workspace = { items, network: 'main', live: true }
test('label sheets require a fresh, complete set of matching Mainnet checks', () => {
  assert.equal(canPrint(items, results, workspace), true)
  for (const w of [
    { live: false },
    { network: 'test' },
    { items: [] },
    ...['retired', 'pending', 'draft'].map(status => ({ items: [items[0], { ...items[1], status }] })),
    { items: [items[0], { ...items[1], tip: 'new' }] }
  ])
    assert.equal(canPrint(items, results, { ...workspace, ...w }), false)
  for (const r of [
    { tip: 'old' },
    { printable: false },
    { ok: false },
    { subject: 'other' },
    { publicCheck: 'partial' },
    { svg: null }
  ]) {
    assert.equal(canPrint(items, [results[0], { ...results[1], ...r }], workspace), false)
  }
  assert.equal(canPrint(items, results.slice(0, 1), workspace), false)
})
test('dashboard distinguishes unavailable evidence, superseded checks and publication problems', () => {
  const info = (changes: any, record = {}) => findings({ ...items[0], ...record }, { ...results[0], ...changes }, true)
  assert.equal(info({ tip: 'old' }).unchecked, true)
  assert.equal(info({ publicCheck: 'failed' }).attention, true)
  assert.equal(info({ publicCheck: 'unavailable' }).attention, true)
  assert.equal(info({ authority: 'unknown' }).missing, true)
  assert.equal(info({}, { status: 'pending' }).attention, true)
  assert.equal(info({}, { status: 'publishing' }).missing, true)
  assert.equal(info({ printable: false }).attention, true)
})
