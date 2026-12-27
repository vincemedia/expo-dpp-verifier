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
