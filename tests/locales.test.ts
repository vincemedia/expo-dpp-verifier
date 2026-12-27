import test from 'node:test'
import assert from 'node:assert/strict'
import { languageFor, languages, translations, translate } from '../src/strings'
import { titles, labels, simpleNames } from '../src/findings'
test('phone locales choose translated UI with an English fallback', () => {
  assert.equal(languageFor('nl-NL'), 'nl')
  assert.equal(languageFor('es_MX'), 'es')
  assert.equal(languageFor('ja-JP'), 'en')
  for (const [key, row] of translations) {
    assert.equal(row.length, languages.length, key)
    assert.ok(
      row.every(s => s.trim().length),
      key
    )
  }
  for (const key of [
    ...Object.values(titles),
    ...Object.values(labels),
    ...Object.values(simpleNames),
    'Check a product',
    'Check again',
    'Checking the history',
    'Comparing public records',
    'Cancel check',
    'Saved details',
    'Open saved report',
    'These details may have changed. We’re checking again.',
    'The check is still running. Compare the serial with the item.',
    'No passport found',
    'Share report',
    'Check saved evidence offline'
  ])
    assert.ok(translations.has(key), key)
  assert.equal(translate('5 of 5 passed', 'nl'), '5 / 5 geslaagd')
  assert.equal(translate('09522156492290', 'de'), '09522156492290')
})
