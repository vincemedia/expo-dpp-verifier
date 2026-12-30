import { ownerFileMatch } from '../../src/evidence.ts'
import { draftReference, inspectDraft } from '../../src/draft.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { workspace, bundleFor, settings, printAllowed } from '../workspace.mts'
import { seen, postApproved, approvedSend, quotation, disposition } from '../publishing.mts'
import { Transaction, LockingScript, UnlockingScript } from '@bsv/sdk'
import { replayEvidence, statusOf } from '../../src/verify.ts'
export const model = {
  reference: '123456789',
  name: 'Harbour bag',
  category: 'luggage',
  material: 'Canvas',
  careNote: 'Use a dry cloth.',
  manufacturer: 'Fitzroy Workshop',
  manufacturerContact: 'hello@workshop.example'
}
test('issue, duplicate protection, local verification, reopen, update, recheck, retire', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'passcheck-')),
    file = join(dir, 'journal.db')
  let w = await workspace({}, file)
  try {
    const product = await w.model(model)
    assert.equal(product.gtin, '09521234567899')
    await assert.rejects(w.model(model), /catalogue/)
    const create = { op: 'ISSUE', gtin: product.gtin, serial: 'BAG-01', requestId: 'first' }
    const first = await w.write(create)
    assert.equal(first.status, 'draft')
    assert.equal((await w.write(create)).tip, first.tip)
    await assert.rejects(w.write({ ...create, requestId: 'second' }), /already/)
    await assert.rejects(w.write({ ...create, serial: 'BAG-02' }), /Request ID/)
    const another = await w.write({ ...create, serial: 'BAG-02', requestId: 'another' })
    const result = await w.inspect(first.id)
    assert.equal(result.printable, false)
    assert.equal(result.ok, true)
    assert.match(result.code!, /^PCD1:/)
    const preview = await inspectDraft(result.code!, new AbortController().signal)
    assert.equal(draftReference(preview), first.tip.slice(0, 6).toUpperCase())
    assert.equal(draftReference({ ...preview, offline: false }), undefined)
    const sealed = (await w.get(first.id)).states[0]!.ownerTier!
    const ciphertext = Buffer.from(sealed.ciphertext, 'base64')
    assert.ok(ownerFileMatch(preview, 0, ciphertext))
    ciphertext[0] ^= 1
    assert.equal(ownerFileMatch(preview, 0, ciphertext), false)
    assert.equal(preview.name, model.name)
    assert.equal(preview.subject, first.id)
    assert.equal(statusOf(preview, 'schema'), 'pass')
    assert.equal(statusOf(preview, 'inclusion'), 'unknown')
    assert.ok(preview.facts.some(([k, v]) => k === 'Materials' && v === 'Canvas'))
    await assert.rejects(inspectDraft(result.code!.slice(0, 100), new AbortController().signal))
    t.diagnostic('Preview size ' + result.code!.length)
    await w.close()
    w = await workspace({}, file)
    assert.equal((await w.list()).items.length, 2)
    const updated = await w.write({
      op: 'UPDATE',
      id: first.id,
      tip: first.tip,
      kind: 'repair',
      note: 'Replaced strap',
      careNote: 'Air dry'
    })
    assert.equal(updated.events.length, 2)
    assert.equal(updated.events.at(-1)?.note, 'Repaired · Replaced strap')
    await assert.rejects(
      w.write({ op: 'UPDATE', id: first.id, tip: first.tip, note: 'Stale', careNote: 'Old' }),
      /newer/
    )
    const r = await w.get(first.id)
    const check = await replayEvidence(bundleFor(r, 'test'), new AbortController().signal)
    assert.equal(check.entries.at(-1)?.note, 'Repaired · Replaced strap')
    assert.equal(statusOf(check, 'schema'), 'pass')
    assert.equal(statusOf(check, 'actorSignatures'), 'pass')
    assert.equal(printAllowed(r, check, 'test'), false)
    assert.equal(printAllowed(r, check, 'main'), false)
    // A deliberately simulated fully checked record exercises the release policy
    // without relying on a funded wallet or publishing the test fixture.
    const active = structuredClone(r)
    active.states.forEach(s => {
      s.network = 'accepted'
    })
    const complete = structuredClone(check)
    complete.network = 'main'
    complete.report.observations.latestState = 'observed'
    complete.report.checks.forEach(c => {
      c.status = 'pass'
    })
    complete.entries.forEach(e => {
      e.copy = 'pass'
    })
    assert.equal(printAllowed(active, complete, 'main'), true)
    assert.equal(printAllowed(active, { ...complete, subject: another.id }, 'main'), false)
    assert.equal(printAllowed({ ...active, status: 'retired' }, complete, 'main'), false)
    complete.report.observations.latestState = 'superseded'
    assert.equal(printAllowed(active, complete, 'main'), false)
    complete.report.observations.latestState = 'observed'
    complete.entries[0]!.copy = 'unknown'
    assert.equal(printAllowed(active, complete, 'main'), false)
    assert.equal((await w.get(another.id)).states.length, 1)
    const retired = await w.write({ op: 'RETIRE', id: first.id, tip: updated.tip, note: 'Recycled' })
    assert.equal(retired.status, 'retired')
    assert.equal(retired.events.at(-1)?.note, 'Recycled')
    await assert.rejects(
      w.write({ op: 'UPDATE', id: first.id, tip: retired.tip, note: 'Oops', careNote: 'Test' }),
      /retired/
    )
    assert.equal((await w.inspect(first.id)).printable, false)
  } finally {
    await w.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('unconfigured workspaces cannot spend, post or imply acceptance', async () => {
  assert.equal(settings({ BSV_NETWORK: 'mainnet', LIVE_PUBLISHING: 'true' }).livePublishing, false)
  assert.throws(() => settings({ PASSCHECK_MODE: 'publish' }))
  assert.throws(
    () =>
      settings({
        PASSCHECK_MODE: 'publish',
        BSV_NETWORK: 'mainnet',
        LIVE_PUBLISHING: 'true',
        PASSPORT_HOST: 'brand.example.org'
      }),
    /licensed/
  )
  await assert.rejects(postApproved(null, ['a']), /approval/)
  assert.equal(disposition('a', { txid: 'a', txStatus: 'UNREACHABLE' }), 'unanswered')
  assert.equal(disposition('a', { txid: 'b', txStatus: 'REJECTED' }), 'unanswered')
  assert.equal(disposition('a', { txid: 'a', txStatus: 'DOUBLE_SPEND_ATTEMPTED' }), 'refused')
  assert.equal(disposition('a', { txid: 'a', txStatus: 'SEEN_ON_NETWORK', detail: 'missing input' }), 'accepted')
  assert.equal(seen('a', { txid: 'a', txStatus: 'ACCEPTED_BY_NETWORK' }), false)
  assert.equal(seen('a', { txid: 'b', txStatus: 'MINED' }), false)
  assert.equal(seen('a', { txid: 'a', txStatus: 'SEEN_ON_NETWORK', competingTxs: ['b'] }), false)
  assert.equal(seen('a', { txid: 'a', txStatus: 'SEEN_ON_NETWORK', competingTxs: [] }), true)
})
test('review binds the requested output, transaction ID, serialized fee and spend cap', async t => {
  const source = new Transaction()
  const script = LockingScript.fromHex('51')
  source.addOutput({ satoshis: 100, lockingScript: script })
  const tx = new Transaction()
  tx.addInput({ sourceTransaction: source, sourceOutputIndex: 0, unlockingScript: new UnlockingScript() })
  tx.addOutput({ satoshis: 1, lockingScript: script })
  tx.addOutput({ satoshis: 89, lockingScript: script })
  const built = { tx, txid: tx.id('hex'), beef: [] }
  const rate = { satoshis: 100, bytes: 1000 }
  const quote = quotation(built, rate, 11, '51')
  assert.equal(quote.fee, 10)
  assert.equal(quote.total, 100)
  assert.equal(quote.bytes, tx.toBinary().length)
  assert.throws(() => quotation(built, rate, 10, '51'))
  assert.throws(() => quotation(built, rate, 11, '52'))
  assert.throws(() => quotation({ ...built, txid: 'incorrect' }, rate, 11, '51'))
  assert.throws(() => quotation(built, { satoshis: 1000, bytes: 1000 }, 11, '51'))
  const methods: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    const method = init.method ?? 'GET'
    methods.push(method)
    if (method === 'POST') {
      assert.equal(init.body, tx.toHexEF())
      return Response.json({ txStatus: 'ACCEPTED_BY_NETWORK' })
    }
    assert.ok(url.endsWith('/tx/' + built.txid))
    return Response.json({ txid: built.txid, txStatus: 'SEEN_ON_NETWORK' })
  })
  const status = await approvedSend('test', built, async () => {
    await assert.rejects(postApproved(null, ['other']), /approval/)
    const result = await postApproved(null, [built.txid])
    return result[0]!.status
  })
  assert.equal(status, 'accepted')
  assert.deepEqual(methods, ['POST', 'GET', 'GET'])
  await assert.rejects(postApproved(null, [built.txid]), /approval/)
})
