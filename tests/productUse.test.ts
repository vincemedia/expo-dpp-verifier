import test from 'node:test'
import assert from 'node:assert/strict'
import { warrantyFor } from '../src/productUse'
import { SIGNED_SAMPLE } from '../src/identity'

const item = { subject: SIGNED_SAMPLE, name: 'Hearth 10', sample: true }
test('warranty question preserves the calendar day, identifies the sample and excludes other claims', () => {
  const result = warrantyFor(
    {
      ...item,
      facts: [
        ['Warranty until', '2036-06-30'],
        ['Contact', 'private@example.org']
      ]
    },
    'en'
  )!
  assert.equal(result.value, '30 Jun 2036')
  assert.match(result.question, /^FICTIONAL SAMPLE\nCan you confirm/)
  assert.match(result.question, /Serial · 792B7797E3D8/)
  assert.doesNotMatch(result.question, /private|https/)
  assert.match(result.question, /From the passport · Warranty until · 30 Jun 2036/)
})
test('unusable dates and missing or zero coverage never imply a warranty', () => {
  for (const date of ['', '0000-00-00', '2036-02-31', 'pending', '2030-01-01T00:00:00Z'])
    assert.equal(
      warrantyFor(
        {
          ...item,
          facts: [
            ['Warranty until', date],
            ['Guarantee', '0 months']
          ]
        },
        'en'
      ),
      undefined
    )
  const term = warrantyFor({ ...item, sample: false, facts: [['Guarantee', '24 months']] }, 'en')!
  assert.equal(term.value, '24 months')
  assert.doesNotMatch(term.question, /SAMPLE|Warranty until/)
})
test('a stated duration stays a duration in the reader’s language', () => {
  const term = warrantyFor({ ...item, sample: false, facts: [['Guarantee', '24 months']] }, 'nl')!
  assert.equal(term.value, '24 maanden')
  assert.match(term.question, /Serienummer · 792B7797E3D8/)
})
