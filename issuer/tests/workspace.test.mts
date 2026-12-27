import { inspectDraft } from '../../src/draft.ts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { workspace, bundleFor, settings, printAllowed } from '../workspace.mts'
import { seen, postApproved } from '../publishing.mts'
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
      note: 'Repaired strap',
      careNote: 'Air dry'
    })
    assert.equal(updated.events.length, 2)
    await assert.rejects(
      w.write({ op: 'UPDATE', id: first.id, tip: first.tip, note: 'Stale', careNote: 'Old' }),
      /newer/
    )
    const r = await w.get(first.id)
    const check = await replayEvidence(bundleFor(r, 'test'), new AbortController().signal)
    assert.equal(check.entries.at(-1)?.note, 'Repaired strap')
    assert.equal(statusOf(check, 'schema'), 'pass')
    assert.equal(statusOf(check, 'actorSignatures'), 'pass')
    assert.equal(printAllowed(r, check, 'test'), false)
    assert.equal(printAllowed(r, check, 'main'), false)
    assert.equal((await w.get(another.id)).states.length, 1)
    const retired = await w.write({ op: 'RETIRE', id: first.id, tip: updated.tip, note: 'Recycled' })
    assert.equal(retired.status, 'retired')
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
  assert.equal(seen('a', { txid: 'a', txStatus: 'ACCEPTED_BY_NETWORK' }), false)
  assert.equal(seen('a', { txid: 'b', txStatus: 'MINED' }), false)
  assert.equal(seen('a', { txid: 'a', txStatus: 'SEEN_ON_NETWORK', competingTxs: ['b'] }), false)
  assert.equal(seen('a', { txid: 'a', txStatus: 'SEEN_ON_NETWORK', competingTxs: [] }), true)
})
