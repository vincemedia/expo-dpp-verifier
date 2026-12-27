import { connector as client, inventory, activity, readWebhook } from '../adapter.mts'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { workspace } from '../workspace.mts'
import { proposal, stage, batches } from '../batches.mts'
import { events, integrations } from '../integrations.mts'
import { application } from '../server.mts'
import { once } from 'node:events'

const heading = 'reference,serial,name,category,material,careNote,manufacturer,manufacturerContact'
const row = '123456789,0001,"Coat, winter",Clothing,Wool,Hand wash,Workshop,hello@example.org'
const input = { batchId: 'test', csv: '\ufeff' + heading + '\r\n' + row + '\r\n' + row.replace('0001', '0002') }

test('validate first, stage once, resume after restart and reject stale proposals', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'passcheck-')),
    db = join(dir, 'studio.db')
  let w = await workspace({}, db)
  try {
    for (const csv of [
      heading + '\n' + row + '\n' + row,
      input.csv.replace('0002', '..'),
      input.csv.replace('0002', '0003').replace('Wool', 'Linen'),
      heading + '\n' + row + ',extra',
      heading + '\n' + Array(101).fill(row).join('\n')
    ])
      await assert.rejects(stage(w, { ...input, csv }, 'operator'))
    assert.deepEqual(await batches(w), [])
    const b = await stage(w, input, 'operator')
    assert.deepEqual(await stage(w, input, 'operator'), b)
    await assert.rejects(stage(w, { ...input, csv: input.csv.replace('0002', '0003') }, 'operator'), /already used/)
    assert.equal((await w.list()).models.length, 0)
    const first = await w.write(await proposal(w, b.id, 0))
    assert.equal(first.serial, '0001')
    assert.equal(first.payload.name, 'Coat, winter')
    await w.close()
    w = await workspace({}, db)
    assert.deepEqual(
      (await batches(w))[0]!.rows.map(r => r.state),
      ['exists', 'ready']
    )
    await assert.rejects(proposal(w, b.id, 0), /changed/)
    await w.write(await proposal(w, b.id, 1))
    const entry = { gtin: first.gtin, serial: first.serial, tip: first.tip, kind: 'sale', note: 'Sold at shop' }
    const sale = { batchId: 'sale', rows: [entry] }
    await stage(w, sale, 'integration')
    await stage(w, { batchId: 'other', rows: [{ ...entry, kind: 'repair' }] }, 'integration')
    const issued = await w.write(await proposal(w, 'sale', 0))
    assert.equal(issued.events.at(-1)?.kind, 'sale')
    await assert.rejects(proposal(w, 'other', 0), /changed/)
    assert.equal((await stage(w, sale, 'integration')).id, 'sale')
    await stage(w, { batchId: 'end', rows: [{ ...entry, tip: issued.tip, kind: 'retirement' }] }, 'integration')
    assert.equal((await w.write(await proposal(w, 'end', 0))).status, 'retired')
    assert.equal((await batches(w)).find(b => b.id === 'end')!.rows[0]!.state, 'exists')
  } finally {
    await w.close()
    rmSync(dir, { recursive: true, force: true })
  }
})
test('connector can stage and read minimal events only, signed deliveries retry and deduplicate', async () => {
  const w = await workspace({}, ':memory:')
  const token = 'x'.repeat(32),
    secret = 'y'.repeat(32)
  const env = { DPP_INTEGRATION_TOKEN: token, DPP_WEBHOOK_URL: 'https://example.org/hook', DPP_WEBHOOK_SECRET: secret }
  const { createServer } = await import('node:http')
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const addr = server.address()
    assert.ok(addr && typeof addr !== 'string')
    const origin = 'http://127.0.0.1:' + addr.port
    const endpoint = origin + '/integrations/v1'
    server.on('request', application(w, origin, undefined, env))
    const headers = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }
    assert.equal((await fetch(endpoint + '/events')).status, 401)
    assert.equal((await fetch(endpoint + '/events', { headers: { ...headers, Origin: origin } })).status, 403)
    const post = { method: 'POST', body: JSON.stringify(input), headers }
    assert.equal((await fetch(endpoint + '/write', post)).status, 404)
    assert.equal((await fetch(origin + '/api/write', post)).status, 403)
    assert.equal((await fetch(endpoint + '/batches', post)).status, 202)
    assert.deepEqual(await events(w), [])
    const item = await w.write(await proposal(w, 'test', 0))
    const feed = await (await fetch(endpoint + '/events', { headers })).json()
    assert.equal(feed[0].txid, item.tip)
    assert.doesNotMatch(JSON.stringify(feed), /Workshop|0002|hello@|Wool/)
    const api = client(token, addr.port)
    assert.deepEqual(await api.events(), feed)
    const stock = { productCode: item.gtin!, serialNumber: 'another', customerEmail: 'private' }
    const receipt = await api.stage('erp', [inventory(stock)])
    assert.equal(receipt.count, 1)
    const sale = activity({
      ...stock,
      serialNumber: item.serial,
      previousTxid: item.tip,
      action: 'sale',
      publicNote: 'Sold in store'
    })
    assert.equal((await api.stage('pos', [sale])).count, 1)
    assert.doesNotMatch(JSON.stringify(await batches(w)), /private/)
    assert.throws(() => integrations(w, env, token))
    assert.throws(() => integrations(w, { ...env, DPP_WEBHOOK_URL: 'http://example.org' }))
    let calls = 0
    let body: Buffer, received: Headers
    const connector = integrations(w, env, undefined, async (_, init) => {
      const h = new Headers(init!.headers)
      body = Buffer.from(String(init!.body))
      received = h
      assert.equal(init!.redirect, 'error')
      assert.equal(h.get('Idempotency-Key'), feed[0].id)
      assert.equal(
        h.get('X-Passcheck-Signature'),
        'sha256=' +
          createHmac('sha256', secret)
            .update(h.get('X-Passcheck-Timestamp') + '.' + init!.body)
            .digest('hex')
      )
      return new Response(null, { status: ++calls === 1 ? 503 : 204 })
    })
    assert.deepEqual(await connector.sync(), { sent: 0, remaining: 1, failed: true })
    assert.deepEqual(await connector.sync(), { sent: 1, remaining: 0, failed: false })
    assert.deepEqual(await connector.sync(), { sent: 0, remaining: 0, failed: false })
    assert.equal(calls, 2)
    assert.deepEqual(readWebhook(body!, received!, secret), feed[0])
    assert.throws(() => readWebhook(Buffer.from('{}'), received!, secret))
    assert.throws(() => readWebhook(body!, received!, secret, Date.now() + 360000))
  } finally {
    server.close()
    await w.close()
  }
})

import { stageDrafts } from '../../examples/catalogue.ts'
test('the catalogue example stages once and never signs without operator review', async () => {
  const w = await workspace({}, ':memory:')
  const token = 'local-fixture-'.repeat(3)
  const { createServer } = await import('node:http')
  const server = createServer().listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const addr = server.address()
    assert.ok(addr && typeof addr !== 'string')
    server.on('request', application(w, 'http://127.0.0.1:' + addr.port, undefined, { DPP_INTEGRATION_TOKEN: token }))
    const stock = ['0001', '0002'].map(serial => ({
      serial,
      reference: '223456789',
      name: 'Field jacket',
      category: 'Clothing',
      material: 'Cotton',
      careNote: 'Wash cold',
      cost: 'private'
    }))
    for (let i = 0; i < 2; i++) await stageDrafts(token, 'jacket-demo-1', stock, addr.port)
    const list = await batches(w)
    assert.equal(list.length, 1)
    assert.deepEqual(
      list[0]!.rows.map(r => r.serial),
      ['0001', '0002']
    )
    assert.equal((await w.list()).items.length, 0)
    assert.doesNotMatch(JSON.stringify(list), /private/)
  } finally {
    server.close()
    await w.close()
  }
})
