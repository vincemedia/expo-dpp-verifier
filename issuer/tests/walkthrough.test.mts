import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceStep, guide, sampleSerial, matchesPhone } from '../public/walkthrough.js'
test('the practice guide resumes without overwriting items or appearing for live issuers', () => {
  const model = { gtin: 'test', name: '<script>Example</script>' }
  const item = { gtin: 'test', serial: 'DEMO-1', tip: 'abc123' + '0'.repeat(58), status: 'draft' }
  const empty = { live: false, models: [], items: [] }
  const saved = { ...empty, models: [model] }
  const draft = { ...saved, items: [item] }
  const live = { ...draft, live: true }
  const no = () => false
  assert.equal(practiceStep(empty, no)?.step, 1)
  assert.equal(practiceStep(saved, no)?.step, 2)
  assert.doesNotMatch(guide(saved, no), /<script>/)
  assert.equal(practiceStep(draft, no)?.step, 3)
  assert.equal(practiceStep(draft, (tip: string) => tip === item.tip)?.step, 4)
  assert.equal(guide(live, no), '')
  assert.equal(sampleSerial(draft, model), 'DEMO-2')
  assert.equal(sampleSerial(live, model), '')
  const check = { tip: item.tip, publicCheck: 'offline', ok: true }
  assert.equal(matchesPhone(check, item.tip, 'aBc123'), true)
  for (const change of [{ ok: false }, { publicCheck: 'passed' }, { tip: 'old' }])
    assert.equal(matchesPhone({ ...check, ...change }, item.tip, 'ABC123'), false)
  assert.equal(matchesPhone(check, item.tip, '000000'), false)
})
import { mapCatalogue, suggestions, mappingForm } from '../public/mapping.js'
import { parse } from 'csv-parse/sync'
test('the updated QR needs its own match after the original', () => {
  const data = {
    live: false,
    models: [{ gtin: 'test' }],
    items: [{ gtin: 'test', status: 'draft', tip: 'new', events: [{ id: 'old' }, { id: 'new' }] }]
  }
  assert.equal(practiceStep(data, (tip: string) => tip === 'old')?.step, 5)
  assert.equal(practiceStep(data, () => true)?.step, 6)
  assert.equal(practiceStep(data, () => false)?.step, 3)
})
test('mapping preserves text, quotes and zeros, drops unselected columns and rejects ambiguity', () => {
  const headers = ['GTIN-14', 'Serial Number', 'Product name', '<script>']
  const rows = [headers, ['001', '000023', 'Box, "Blue"', 'private']]
  assert.doesNotMatch(mappingForm(headers), /<script>/)
  const output = mapCatalogue(rows, suggestions(headers))
  assert.deepEqual(parse(output), [
    ['gtin', 'serial', 'name'],
    ['001', '000023', 'Box, "Blue"']
  ])
  assert.throws(() => mapCatalogue(rows, ['gtin', 'serial', 'serial', '']))
  assert.throws(() => mapCatalogue(rows, ['gtin', '', '', '']))
})
