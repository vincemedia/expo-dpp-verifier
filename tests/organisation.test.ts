import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { replayEvidence, type Result } from '../src/verify'
import { versions } from '../src/evidence'
import { checkFields, claims, signerLevel, snapshot } from '../src/claims'
import { discover, checkRelated, interpretCredential, type EvidenceService } from '../src/related'
import { currentEvidence, organisationGaps, validateOrganisation } from '../src/organisation'
const load = async () =>
  replayEvidence(JSON.parse(readFileSync('docs/proofs/valid.json', 'utf8')), new AbortController().signal)
function fixtures(file: Result) {
  const r = { ...file, offline: false }
  const gtin = '09522156492290'
  const issuer = 'did:web:maker.example'
  const service: EvidenceService = {
    resolver: 'https://records.example/evidence',
    verifier: 'https://checker.example/api/verifier',
    bindings: [{ network: r.network, gtin, origin: new URL(r.subject).origin, key: r.entries[0]!.actor, did: issuer }]
  }
  const id = 'https://records.example/doc'
  const vc = {
    id,
    issuer,
    type: ['VerifiableCredential', 'ProductDataCredential'],
    credentialSubject: { id: 'https://id.gs1.org/01/' + gtin },
    credentialStatus: { type: 'BitstringStatusListEntry', statusPurpose: 'revocation' },
    proof: { type: 'DataIntegrityProof' }
  }
  const valid = {
    verified: true,
    results: [{ verified: true }],
    statusResult: { verified: true },
    gs1Result: {
      credentialId: id,
      credentialName: 'ProductDataCredential',
      verified: true,
      errors: [],
      resolvedCredential: { verified: true, errors: [] }
    }
  }
  return { r, service, vc, valid }
}
test('field rules preserve zero and false and distinguish missing from malformed values', async () => {
  const file = await load(),
    rows = versions(file)
  const fields = checkFields(
    {
      ...rows[0]!,
      fields: { profile: 'bag', profileVersion: 1, weight: 0, repairable: false, date: '2026-02-31', serial: 'wrong' }
    },
    file.subject,
    {
      'bag@1': [
        { field: 'weight', label: 'Weight', kind: 'number', min: 0 },
        { field: 'repairable', label: 'Can repair', kind: 'boolean' },
        { field: 'date', label: 'Made', kind: 'date' },
        { field: 'serial', label: 'Number', kind: 'serial' },
        { field: 'country', label: 'Country', kind: 'text' },
        { field: 'site', label: 'Website', kind: 'url', optional: true }
      ]
    }
  )
  assert.deepEqual(
    fields.map(f => f.state),
    ['valid', 'valid', 'invalid', 'invalid', 'missing', 'optional']
  )
  assert.equal(snapshot(rows, 0)?.changes.length, 0)
  assert.equal(snapshot(rows, 2)?.changes.length, 0)
  const changed = { ...rows[2]!, fields: { ...rows[2]!.fields, repairCount: 2 } }
  assert.equal(snapshot([...rows, changed], 3)?.changes[0]?.to, '2')
  for (const claim of claims(file, rows)) {
    assert.equal(claim.actor, file.entries[claim.since - 1]!.actor)
    assert.equal(claim.source, rows[claim.since - 1]!.entry)
  }
  assert.equal(signerLevel(file), 'Signed · issuer unknown')
  assert.equal(signerLevel({ ...file, issuerRevoked: true }), 'Signing key cancelled')
  assert.throws(() => validateOrganisation({ policy: { requireGS1: true } }))
  assert.throws(() => validateOrganisation({ policy: { maxMinutes: -1 } }))
  assert.throws(() => validateOrganisation({ policy: { typo: true } as never }))
  assert.deepEqual(organisationGaps(file, false, undefined, { policy: { requireLabel: true } }), [
    'Compare the printed number'
  ])
})
test('only the configured resolver and exact subject can supply supported evidence links', () => {
  const anchor = 'https://maker.example/a'
  const href = 'https://registry.example/proof'
  const data = {
    linkset: [
      { anchor: 'other', dcc: [{ href }] },
      {
        anchor,
        'untp:dcc': [
          { href },
          { href },
          { href: 'https://elsewhere.example/x' },
          { href: 'http://registry.example/x' },
          { href: 'https://u@registry.example/y' }
        ],
        pip: [{ href: href + 'a' }],
        unrelated: [{ href: href + 'b', type: 'application/vc+jwt' }]
      }
    ]
  }
  assert.deepEqual(
    discover(data, anchor, 'https://registry.example/api').map(x => x.href),
    [href, href + 'b']
  )
})
test('GS1 verification needs a matching issuer, product, licence chain, proof and credential status', async () => {
  const { r, vc, service, valid } = fixtures(await load())
  const check = (v: unknown, reply: unknown = valid, result = r) =>
    interpretCredential(result, service, 'dpp', v, [reply])
  assert.equal(check(vc).gs1, true)
  assert.equal(check(vc).domain, 'maker.example')
  assert.equal(check({ ...vc, issuer: 'did:web:wrong' }).state, 'unbound')
  assert.equal(check({ ...vc, credentialSubject: { id: r.subject + '0' } }).state, 'wrongItem')
  assert.equal(check({ ...vc, validUntil: '2000-01-01T00:00:00Z' }).state, 'expired')
  assert.equal(check({ ...vc, validFrom: 'invalid' }).state, 'expired')
  assert.equal(check(vc, { ...valid, results: [] }).state, 'invalid')
  assert.equal(check(vc, { ...valid, statusResult: { verified: false } }).state, 'statusFailed')
  assert.equal(check(vc, { ...valid, statusResult: undefined }).state, 'noStatus')
  assert.equal(check({ ...vc, credentialStatus: undefined }).state, 'noStatus')
  assert.equal(
    check(vc, { ...valid, gs1Result: { ...valid.gs1Result, resolvedCredential: { verified: false } } }).state,
    'invalid'
  )
  assert.equal(check(vc, valid, { ...r, issuerRevoked: true }).gs1, false)
  assert.equal(check(vc, valid, { ...r, network: 'test' }).gs1, false)
  const linked = {
    ...vc,
    type: ['VerifiableCredential', 'ProductClaim'],
    credentialSubject: { id: r.subject, modelName: 'Hearth 10', extra: 'bad' }
  }
  const value = versions(r).at(-1)!.fields
  const key = Object.keys(value).find(k => typeof value[k] === 'string')!
  const exact = check({ ...linked, credentialSubject: { id: r.subject, [key]: value[key] } })
  assert.deepEqual(exact.fields, [key])
  assert.equal(exact.gs1, false)
})
test('opt-in EECC request sends only the credential, leaves history untouched, expires and cannot cross versions', async t => {
  const { r, vc, service, valid } = fixtures(await load())
  const original = JSON.stringify(r)
  const org = validateOrganisation({ evidence: service, policy: { requireGS1: true } })
  const calls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, opts: RequestInit) => {
    calls.push(url)
    assert.equal(opts.redirect, 'error')
    assert.equal(opts.credentials, 'omit')
    if (url.startsWith(service.resolver))
      return Response.json({ linkset: [{ anchor: r.subject, dpp: [{ href: vc.id }] }] })
    if (url === vc.id) return Response.json(vc)
    assert.equal(url, service.verifier + '/gs1')
    assert.deepEqual(JSON.parse(String(opts.body)), [vc])
    return Response.json([valid])
  })
  const signal = new AbortController().signal
  await assert.rejects(checkRelated({ ...r, offline: true }, service, signal))
  assert.equal(calls.length, 0)
  const answer = await checkRelated(r, service, signal)
  assert.equal(calls.length, 3)
  assert.match(signerLevel(r, answer), /signing domain/)
  assert.equal(signerLevel({ ...r, issuerRevoked: true }, answer), 'Signing key cancelled')
  assert.equal(JSON.stringify(r), original)
  assert.deepEqual(organisationGaps(r, true, answer, org), [])
  assert.equal(currentEvidence({ ...r, entries: r.entries.slice(0, 1) }, answer, org), undefined)
  assert.equal(currentEvidence(r, answer, org, answer.checkedAt + 300000), undefined)
  assert.ok(organisationGaps(r, true, undefined, org).length)
})
