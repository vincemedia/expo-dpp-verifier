import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import express from 'express'
import { stage, type Studio } from './batches.mts'
import { Problem } from './publishing.mts'

export async function events(w: Studio) {
  const { items, network, live } = await w.list()
  const mode = live ? 'published' : 'draft'
  return items.flatMap(item => {
    const available = []
    for (const entry of item.events) {
      if (entry.network !== (live ? 'accepted' : 'dry-run')) break
      available.push({
        version: 1,
        id: [mode, network, entry.id].join(':'),
        mode,
        network,
        passportId: item.id,
        gtin: item.gtin,
        serial: item.serial,
        op: entry.op,
        kind: entry.kind,
        txid: entry.id,
        timestamp: entry.time
      })
    }
    return available
  })
}
export function integrations(w: Studio, env: NodeJS.ProcessEnv, operator?: string, send = fetch) {
  const { DPP_INTEGRATION_TOKEN: token, DPP_WEBHOOK_URL: url, DPP_WEBHOOK_SECRET: key } = env
  const keys = [token, key].filter(Boolean)
  if (
    keys.some(
      v =>
        !v ||
        v.trim().length < 32 ||
        [operator, env.BRAND_ROOT_SECRET, env.MANAGED_IDENTITY_SECRET, env.WALLET_ROOT_KEY].includes(v)
    ) ||
    new Set(keys).size !== keys.length
  )
    throw Error('Use separate integration secrets of at least 32 characters.')
  if (url || key) {
    const target = url && new URL(url)
    if (!key || !target || target.protocol !== 'https:' || target.username || target.password || target.hash)
      throw Error('Configure an HTTPS webhook URL and a separate webhook secret.')
  }
  const router = express.Router()
  router.use((req, res, next) => {
    if (!token) return res.sendStatus(404)
    if (
      req.get('Origin') !== undefined ||
      req.get('Sec-Fetch-Site') !== undefined ||
      (req.method === 'POST' && !req.is('application/json'))
    )
      return res.sendStatus(403)
    const got = Buffer.from(req.get('Authorization') ?? '')
    const expected = Buffer.from('Bearer ' + token)
    if (got.length !== expected.length || !timingSafeEqual(got, expected)) return res.sendStatus(401)
    next()
  })
  router.post('/batches', express.json({ limit: '256kb' }), async (req, res) => {
    const b = await stage(w, req.body, 'integration')
    res.status(202).json({ batchId: b.id, received: b.created, count: b.rows.length })
  })
  router.get('/events', async (_, res) => res.json(await events(w)))
  router.use((_, res) => res.sendStatus(404))

  // Manual, at-least-once delivery. Never wait for an external system in the wallet path.
  let running = false
  const destination = createHash('sha256')
    .update(url ?? '')
    .digest('hex')
  async function sync() {
    if (!url || !key) throw new Problem('No webhook configured.', 404)
    if (running) throw new Problem('Sync already in progress.', 409)
    running = true
    try {
      const remaining = []
      for (const event of await events(w)) {
        const receipt = 'delivery:' + destination + ':' + event.id
        if (!(await w.records.get(receipt))) remaining.push({ event, receipt })
      }
      let sent = 0
      for (const { event, receipt } of remaining.slice(0, 20)) {
        const timestamp = String(Math.floor(Date.now() / 1000))
        const body = JSON.stringify(event)
        const signature = createHmac('sha256', key)
          .update(timestamp + '.' + body)
          .digest('hex')
        try {
          const response = await send(url, {
            method: 'POST',
            redirect: 'error',
            signal: AbortSignal.timeout(2000),
            body,
            headers: {
              'Content-Type': 'application/json',
              'Idempotency-Key': event.id,
              'X-Passcheck-Timestamp': timestamp,
              'X-Passcheck-Signature': 'sha256=' + signature
            }
          })
          await response.body?.cancel()
          if (!response.ok) break
        } catch {
          break
        }
        await w.records.save(receipt, true, true)
        sent++
      }
      return { sent, remaining: remaining.length - sent, failed: sent < Math.min(20, remaining.length) }
    } finally {
      running = false
    }
  }
  return { router, sync, enabled: Boolean(token), webhook: Boolean(url) }
}
