// Copy this module into a trusted server-side integration. It only needs Node.
import { createHmac, timingSafeEqual } from 'node:crypto'

type Stock = { productCode: string; serialNumber: string }
type Change = Stock & {
  action: 'sale' | 'repair' | 'refurbishment' | 'recycling' | 'retirement'
  publicNote: string
  previousTxid: string
}

// Allowlist fields so internal IDs, costs and customer data stay in your system.
export function inventory(item: Stock) {
  return { gtin: item.productCode, serial: item.serialNumber }
}
export function activity(item: Change) {
  return { ...inventory(item), kind: item.action, note: item.publicNote, tip: item.previousTxid }
}

export function connector(token: string, port = 4178) {
  if (!Number.isInteger(port) || port < 1 || port > 65535 || !token || token.trim().length < 32)
    throw Error('Check the local port and connector token.')
  const base = 'http://127.0.0.1:' + port + '/integrations/v1/'
  async function request(path: string, data?: unknown) {
    const res = await fetch(base + path, {
      method: data ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(15000),
      redirect: 'error'
    })
    if (!res.ok)
      throw Error(
        'Studio returned ' +
          res.status +
          ' · ' +
          ((await res.json().catch(() => ({}))).error ?? 'Check connector configuration.')
      )
    return res.json()
  }
  return {
    events: () => request('events'),
    stage: (batchId: string, rows: Record<string, string>[]) => request('batches', { batchId, rows })
  }
}

// Verify the raw request before parsing. The receiver must also deduplicate event.id.
export function readWebhook(raw: Buffer, headers: Headers, secret: string, now = Date.now()) {
  const timestamp = headers.get('X-Passcheck-Timestamp')
  const signature = headers.get('X-Passcheck-Signature')
  if (
    !secret ||
    secret.trim().length < 32 ||
    !timestamp ||
    !/^\d{10}$/.test(timestamp) ||
    Math.abs(now / 1000 - Number(timestamp)) > 300 ||
    !signature ||
    !/^sha256=[0-9a-f]{64}$/.test(signature)
  )
    throw Error('Invalid or expired webhook.')
  const expected = createHmac('sha256', secret)
    .update(timestamp + '.')
    .update(raw)
    .digest()
  if (!timingSafeEqual(expected, Buffer.from(signature.slice(7), 'hex'))) throw Error('Invalid signature.')
  const event = JSON.parse(raw.toString('utf8'))
  if (
    event?.version !== 1 ||
    !['published', 'draft'].includes(event.mode) ||
    !['main', 'test'].includes(event.network) ||
    !/^[0-9a-f]{64}$/.test(event.txid) ||
    event.id !== [event.mode, event.network, event.txid].join(':') ||
    event.id !== headers.get('Idempotency-Key')
  )
    throw Error('Unexpected event.')
  return event
}
