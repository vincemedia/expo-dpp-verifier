import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
const read = (path: string) => JSON.parse(readFileSync(path, 'utf8'))
test('Passcheck has its own app identity and only its own incoming link scheme', () => {
  const { expo } = read('app.json')
  assert.equal(expo.name, 'Passcheck')
  assert.equal(expo.slug, 'expo-dpp-verifier')
  assert.equal(expo.scheme, 'passcheck')
  assert.equal(expo.android.package, 'com.vincemedia.dppverifier')
  assert.equal(expo.ios.bundleIdentifier, expo.android.package)
  assert.equal(expo.android.intentFilters, undefined)
  assert.equal(expo.ios.associatedDomains, undefined)
  assert.equal(expo.android.allowBackup, false)
  assert.ok(expo.android.blockedPermissions.includes('android.permission.RECORD_AUDIO'))
  assert.ok(
    !JSON.stringify(expo).match(
      /bsv-wallet|bsv-browser|peerpay|org\.bsvassociation\.browser|435e9e20-dd2a-4be5-8684-af5809f913bb|NFCReaderUsageDescription/i
    )
  )
})
test('no wallet, web browser, transaction submission or NFC integration is linked directly', () => {
  const { dependencies } = read('package.json')
  const names = Object.keys(dependencies)
  assert.deepEqual(
    names.filter(n => /wallet|webview|web-browser|nfc|webrtc|secure-store|peerpay/i.test(n)),
    []
  )
  assert.deepEqual(names.filter(n => n.startsWith('@bsv/')).sort(), [
    '@bsv/dpp-profiles',
    '@bsv/dpp-protocol',
    '@bsv/sdk',
    '@bsv/templates'
  ])
})
