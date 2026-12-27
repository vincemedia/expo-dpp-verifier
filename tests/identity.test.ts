import test from 'node:test'
import assert from 'node:assert/strict'
import { photoPassport, parseInput, bindSubject, SAMPLE, SIGNED_SAMPLE, SAMPLE_KEY } from '../src/identity'
test('page address is distinct from signed ID and only its exact item can resolve', () => {
  const i = parseInput(SAMPLE + '?private=ignored#abc')
  assert.equal(i.requested, SAMPLE)
  assert.equal(i.exact, 'https://dpp.bsvblockchain.tech/' + SAMPLE_KEY)
  assert.equal(bindSubject(i, [SIGNED_SAMPLE], true), SIGNED_SAMPLE)
  assert.throws(() => bindSubject(i, [SIGNED_SAMPLE + 'Z'], true))
  assert.throws(() => bindSubject(i, [SIGNED_SAMPLE, i.exact!], true))
  assert.throws(() => bindSubject(i, [SIGNED_SAMPLE], false))
})
test('unrelated hosts cannot substitute a matching product code', () => {
  const i = parseInput('https://shop.example/' + SAMPLE_KEY)
  assert.throws(() => bindSubject(i, [SIGNED_SAMPLE], true))
  assert.equal(bindSubject(i, [i.exact!], false), i.exact)
})
test('read historical identifiers while reporting bad check digits', () => {
  assert.equal(parseInput('/' + SAMPLE_KEY).validDigit, true)
  assert.equal(parseInput(SAMPLE_KEY.replace('290/', '291/')).validDigit, false)
})
test('reject unrelated links, credentials, malformed codes and dot segments', () => {
  for (const value of [
    '',
    'javascript:alert(0)',
    'https://example.com',
    'https://a@b/' + SAMPLE_KEY,
    '01/123/21/42',
    SAMPLE + '/%2E%2e',
    SAMPLE + '/SERIAL/..?query',
    SAMPLE + '/SERIAL/%2e%2e#fragment',
    '01/unused/' + SAMPLE_KEY,
    SAMPLE + '%00',
    SAMPLE + '%EF',
    '01/09522156492290/10/'
  ])
    assert.throws(() => parseInput(value))
})
import { exactInput } from '../src/identity'
test('opaque identifiers are explicit and never rewritten', () => {
  assert.throws(() => parseInput('urn:example:passport:1'))
  assert.equal(exactInput('urn:example:passport:1').exact, 'urn:example:passport:1')
  assert.throws(() => exactInput('ü'.repeat(257)))
})

test('resolver discovery cannot establish a binding to a different operator or insecure origin', () => {
  for (const host of ['https://shop.example', 'http://dpp.bsvb.net', 'https://dpp.bsvb.net:8443']) {
    const id = host + '/' + SAMPLE_KEY
    assert.throws(() => bindSubject(parseInput(SAMPLE), [id], true))
    assert.throws(() => bindSubject(parseInput(SAMPLE_KEY), [id], true))
    assert.equal(bindSubject(parseInput(id), [id], false), id)
  }
})

import { incomingLink, isQuickScan } from '../src/links'
test('external links can only prefill one supported public identifier and strip private link parameters', () => {
  const prefix = 'passcheck://check?link='
  const link = prefix + encodeURIComponent(SAMPLE + '?token=private#hidden')
  assert.equal(incomingLink(link), SAMPLE)
  for (const url of [
    null,
    prefix + 'opaque',
    prefix + 'a'.repeat(5000),
    link + '&link=' + SIGNED_SAMPLE,
    prefix + encodeURIComponent('https://user:password@shop.example/' + SAMPLE_KEY),
    prefix + encodeURIComponent(SAMPLE + '\u202e')
  ])
    assert.equal(incomingLink(url), undefined)
})
test('exact ID entry cannot forward URL credentials to the public index', () => {
  assert.throws(() => exactInput('https://name:password@shop.example/record'))
  assert.equal(exactInput('urn:example:public').exact, 'urn:example:public')
})

test('photo import requires one supported QR and strips private parameters before review', () => {
  assert.equal(photoPassport([{ data: SAMPLE + '?token=private#hidden' }]), SAMPLE)
  assert.equal(photoPassport([{ data: SAMPLE_KEY }]), SAMPLE_KEY)
  assert.throws(() => photoPassport([]), /No QR code/)
  assert.throws(() => photoPassport([{ data: SAMPLE }, { data: SIGNED_SAMPLE }]), /More than one/)
  assert.throws(() => photoPassport([{ data: 'https://example.com/' }]), /supported passport/)
  assert.throws(() => photoPassport([{ data: 'urn:example:public' }]), /supported passport/)
})

test('Quick Scan only opens the scanner and cannot carry a product or change the network', () => {
  assert.equal(isQuickScan('passcheck://scan'), true)
  assert.equal(incomingLink('passcheck://scan'), undefined)
  for (const url of [
    null,
    'passcheck://scan?link=' + SAMPLE,
    'passcheck://scan#test',
    'passcheck://scan/path',
    'passcheck://scan.example',
    'passcheck://scan@evil.example',
    'https://scan',
    'passcheck://check?link=' + SAMPLE
  ]) {
    assert.equal(isQuickScan(url), false)
  }
})

import { scopeOf } from '../src/identity'
test('model, lot and combined item links stay bound to the exact identifier', () => {
  const model = 'https://maker.example/01/09522156492290'
  const batch = model + '/10/L%2001'
  const item = batch + '/21/09'
  for (const [subject, scope] of [
    [model, 'model'],
    [batch, 'batch'],
    [item, 'item']
  ] as const) {
    const id = parseInput(subject + '?session=private')
    assert.equal(scopeOf(subject), scope)
    assert.equal(id.discover, false)
    assert.equal(bindSubject(id, [subject], false), subject)
    assert.throws(() => bindSubject(id, [SIGNED_SAMPLE], true))
    assert.throws(() => bindSubject(id, [SIGNED_SAMPLE], false))
  }
  assert.equal(parseInput(item).lot, 'L 01')
  assert.equal(parseInput(item).serial, '09')
  for (const id of ['01/09522156492290', '01/09522156492290/10/LOT']) assert.equal(parseInput(id).exact, id)
  for (const part of ['/10/%20', '/10/%00', '/10/%EE', '/21/42/10/4']) assert.throws(() => parseInput(model + part))
})
test('associated links prefill only the chosen HTTPS host and known routes', () => {
  const old = process.env.EXPO_PUBLIC_PASSPORT_ORIGIN
  const origin = 'https://labels.example'
  try {
    process.env.EXPO_PUBLIC_PASSPORT_ORIGIN = origin
    const path = '/' + SAMPLE_KEY
    assert.equal(incomingLink(origin + path + '?tracking=private'), origin + path)
    for (const prefix of [
      origin + '.evil.com',
      origin + '/extra',
      'http://labels.example',
      'https://user@labels.example'
    ])
      assert.equal(incomingLink(prefix + path), undefined)
  } finally {
    if (old == null) delete process.env.EXPO_PUBLIC_PASSPORT_ORIGIN
    else process.env.EXPO_PUBLIC_PASSPORT_ORIGIN = old
  }
})
test('associated domains require release identities and narrow route prefixes', () => {
  const { files, passportHost } = require('../scripts/associations.cjs')
  const config = require('../app.json').expo
  assert.throws(() => files(config))
  assert.throws(() => passportHost('https://labels.example/redirect'))
  const result = files(config, 'ABCDEFGHIJ', Array(32).fill('aa').join(':'))
  assert.equal(result['assetlinks.json'][0].target.package_name, config.android.package)
  assert.deepEqual(
    result['apple-app-site-association'].applinks.details[0].components.map((p: any) => p['/']),
    ['/01/*', '/passport/*', '/u/*']
  )
})
