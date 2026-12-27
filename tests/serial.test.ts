import { serialCandidates } from '../src/serial'
import assert from 'node:assert/strict'
import test from 'node:test'
test('serial suggestions preserve zeros, case, spacing and OCR ambiguities without using the passport', () => {
  assert.deepEqual(serialCandidates(['Model123', 'S/N: 00Ol-I1', 'Serial No. 00Ol-I1', 'Serial number', 'Qa 00']), [
    '00Ol-I1',
    'Qa 00'
  ])
  assert.deepEqual(serialCandidates(['Serial: 792B7797E3D0']), ['792B7797E3D0'])
  assert.deepEqual(serialCandidates(['123', '678', 'NúMero de serie: C09']), ['C09'])
  assert.deepEqual(serialCandidates(['https://x.test/ABC123', '123', '123', 'GTIN456', 'ABC', 'Serial: A\u202e7']), [
    '123',
    'GTIN456'
  ])
  assert.equal(serialCandidates(Array.from({ length: 200 }, (_, i) => 'XX' + i)).length, 5)
})
