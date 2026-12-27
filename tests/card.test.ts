import test from 'node:test'
import assert from 'node:assert/strict'
import { passportCode } from '../src/card'
import { SAMPLE, SIGNED_SAMPLE } from '../src/identity'
test('QR encodes the public sample, never a tracking query, opaque ID or test link', () => {
  const code = passportCode({ network: 'main', subject: SIGNED_SAMPLE })
  assert.equal(code?.url, SAMPLE)
  assert.ok(code && code.path.length > 100)
  for (const subject of [SIGNED_SAMPLE + '?x=abc', 'urn:passport:id', 'javascript:alert(1)'])
    assert.equal(passportCode({ network: 'main', subject }), undefined)
  assert.equal(passportCode({ network: 'test', subject: SIGNED_SAMPLE }), undefined)
})
