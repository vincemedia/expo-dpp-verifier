import { publicationView } from './publication.mts'
import { practiceSnapshot } from './brc280.mts'
import { integrations } from './integrations.mts'
import { batches, proposal, stage } from './batches.mts'
import express from 'express'
import { timingSafeEqual } from 'node:crypto'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import qrcode from 'qrcode-generator'
import { workspace, bundleFor, eventNote } from './workspace.mts'
import { Problem } from './publishing.mts'
import { WriteRefused } from './.engine/src/writer.js'

function svg(code: string) {
  const qr = qrcode(0, 'M')
  qr.addData(code, 'Byte')
  qr.make()
  return qr.createSvgTag({ cellSize: 6, margin: 24, scalable: true })
}
const esc = (x: any) =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const publicPage = (view: ReturnType<typeof publicationView>, network: string, reader?: string) => {
  const item = view.selected
  const state = item.states.at(-1)
  if (!state || item.states.some((s: any) => s.network !== 'accepted'))
    throw new Problem('This item is awaiting publication.', 409)
  const payload = JSON.parse(state.payloadPublic)
  const details = (rows: unknown[][]) =>
    rows
      .filter(([, v]) => v != null)
      .map(([k, v]) => '<dt>' + esc(k) + '</dt><dd>' + esc(v) + '</dd>')
      .join('')
  const identity = details([
    ['Serial number', payload.serialNumber],
    ['Made by', payload.manufacturer]
  ])
  const extra = details([
    ['Contact', payload.manufacturerContact],
    ['Material', payload.materials?.[0]?.material],
    ['Care', payload.careNote],
    ['Guarantee (months)', payload.guarantee]
  ])
  const previous = view.history.lastPublishedVersion
  const older = view.version < view.latest
  const checkLink =
    reader &&
    esc(
      reader +
        '/#link=' +
        encodeURIComponent(item.passportId) +
        '&network=' +
        network +
        '&record=' +
        state.txid +
        ':' +
        state.outputIndex
    )
  const verify = checkLink ? '<a class="button" href="' + checkLink + '">Verify in this browser</a>' : ''
  const journey = item.states
    .map(
      (entry, i) =>
        '<li><a href="?version=' +
        (i + 1) +
        '">Version ' +
        (i + 1) +
        '</a> · ' +
        esc(entry.timestamp.slice(0, 10)) +
        ' · ' +
        esc(({ ISSUE: 'Issued', UPDATE: 'Updated', RETIRE: 'Retired' } as Record<string, string>)[entry.op]) +
        ' ' +
        esc(eventNote(entry)) +
        '</li>'
    )
    .join('')
  return (
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Product passport</title><link rel="stylesheet" href="/studio.css"><main class="landing card"><span class="pill">From the maker · Version ' +
    view.version +
    ' of ' +
    view.latest +
    '</span><h1>' +
    esc(payload.name) +
    '</h1>' +
    (network === 'test' ? '<p class="notice">Test passport · Not for sale</p>' : '') +
    (item.status === 'retired'
      ? '<p class="danger">This passport is no longer in use. Ask the maker for a current one.</p>'
      : '') +
    '<dl>' +
    identity +
    '</dl>' +
    (older
      ? '<p class="notice">This is an older version. It may be missing updates.</p><a class="button" href="' +
        esc(item.passportId) +
        '">View the latest version</a>'
      : '') +
    (!view.ready
      ? '<p>The full history isn’t ready to check yet. Try again in a minute.</p><a ' +
        (older ? '' : 'class="button" ') +
        'href="?version=' +
        view.version +
        '">Check again</a>' +
        (previous ? '<p><a href="?version=' + previous + '">View earlier version ' + previous + '</a></p>' : '')
      : !older
        ? '<p>Compare the serial number on the item. Then check if anyone changed the signed history.</p>' + verify
        : '') +
    (extra ? '<details><summary>Product details</summary><dl>' + extra + '</dl></details>' : '') +
    '<details><summary>Product journey</summary><ol>' +
    journey +
    '</ol></details>' +
    '<details><summary>More ways to check</summary>' +
    (!view.ready || older ? verify : '') +
    (view.ready ? '<p><a download href="' + esc(view.proof) + '">Download public proof</a></p>' : '') +
    (older
      ? ''
      : network === 'main'
        ? '<a class="button" href="passcheck://check?link=' +
          encodeURIComponent(item.passportId) +
          '">Open in Passcheck ↗</a>'
        : '<p>Choose Testnet in Passcheck, then paste this link.</p>') +
    '<p class="mono">' +
    esc(item.passportId) +
    '</p></details></main></html>'
  )
}
export function application(
  w: Awaited<ReturnType<typeof workspace>>,
  origin: string,
  secret?: string,
  env: NodeJS.ProcessEnv = {}
) {
  const reader = env.PUBLIC_VERIFIER_ORIGIN
  if (reader && (!reader.startsWith('https://') || new URL(reader).origin !== reader))
    throw Error('Use an HTTPS verifier origin')
  const app = express()
  const local = new URL(origin)
  if (w.live && (!secret || secret.length < 32)) throw Error('Missing operator access token')
  app.disable('x-powered-by')
  app.use((req, res, next) => {
    res.set({
      'Content-Security-Policy':
        "default-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'; object-src 'none'; img-src 'self' data: blob:",
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Cache-Control': 'no-store'
    })
    const host = req.headers.host
    if (host === local.host) return next()
    if (
      w.live &&
      host === w.host &&
      req.method === 'GET' &&
      (req.path.startsWith('/01/') || ['/studio.css', '/heading.ttf', '/body.ttf'].includes(req.path))
    )
      return next()
    res.sendStatus(403)
  })
  app.get(['/01/:gtin/21/:serial', '/01/:gtin/21/:serial/proof', '/01/:gtin/21/:serial/history'], async (req, res) => {
    if (!w.live) throw new Problem('Local drafts have no public product page.', 404)
    const match = /^(\/01\/\d{14}\/21\/[a-zA-Z0-9._-]{1,20})(?:\/(history|proof))?$/.exec(req.path)
    if (!match) throw new Problem('Unknown label.', 404)
    const id = 'https://' + w.host + match[1]
    const item = await w.get(id)
    if (item.passportId !== id) throw new Problem('Unknown label.', 404)
    if (reader) res.set('Access-Control-Allow-Origin', reader)
    if (item.states.some(s => s.network !== 'accepted')) {
      res.set('Retry-After', '60').status(409)
      if (!match[2] && req.accepts(['html', 'application/ld+json']) === 'html')
        return res
          .type('html')
          .send(
            '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Passport not ready</title><link rel="stylesheet" href="/studio.css"><main class="landing card"><h1>This passport isn’t ready yet</h1><p>The maker is still sharing the record. Try again in a minute.</p><a class="button" href="' +
              esc(id) +
              '">Check again</a></main></html>'
          )
      return res.json({ code: 'PUBLICATION_PENDING', subject: id, network: w.network, error: 'Awaiting publication.' })
    }
    const view = publicationView(item, w.network, req.query.version)
    if (match[2] === 'history') return res.json(view.history)
    if (match[2] === 'proof') {
      if (!view.ready)
        return res.set('Retry-After', '60').status(409).json({
          code: view.history.code,
          subject: id,
          network: w.network,
          version: view.version,
          lastPublishedVersion: view.history.lastPublishedVersion,
          error: 'Block proof pending. Check again later.'
        })
      const data = view.download()
      return res.attachment('passport-v' + view.version + '.json').json(data)
    }
    res.vary('Accept')
    if (req.accepts(['html', 'application/ld+json']) === 'application/ld+json')
      return res.type('application/ld+json').send(JSON.stringify(view.jsonLd))
    return res.type('html').send(publicPage(view, w.network, reader))
  })
  const connector = integrations(w, env, secret)
  app.use('/integrations/v1', connector.router)
  app.use(
    '/api',
    (req, res, next) => {
      if (req.get('Origin') && req.get('Origin') !== origin) return res.sendStatus(403)
      if (req.method !== 'GET' && (req.get('Origin') !== origin || !req.is('application/json')))
        return res.sendStatus(403)
      if (w.live) {
        const got = Buffer.from(req.get('Authorization') ?? '')
        const expected = Buffer.from('Bearer ' + secret)
        if (got.length !== expected.length || !timingSafeEqual(got, expected))
          return res.status(401).json({ error: 'Enter the operator access token.' })
      }
      next()
    },
    (req, res, next) =>
      express.json({ limit: req.path === '/batches' ? '256kb' : '24kb', strict: true })(req, res, next)
  )
  app.get('/api/batches', async (_, res) =>
    res.json({ batches: await batches(w), integration: connector.enabled, webhook: connector.webhook })
  )
  app.post('/api/batches', async (req, res) => res.status(201).json({ id: (await stage(w, req.body, 'operator')).id }))
  app.post('/api/sync', async (_, res) => res.json(await connector.sync()))
  app.get('/api/workspace', async (_, res) => res.json(await w.list()))
  app.post('/api/models', async (req, res) => res.status(201).json(await w.model(req.body)))
  let approval: { id: string; done: Promise<any> } | undefined
  app.post('/api/write', async (req, res) => {
    const data =
      req.body?.batchId !== undefined
        ? { ...(await proposal(w, req.body.batchId, req.body.row)), confirmNetwork: req.body.confirmNetwork }
        : req.body
    if (!data || !['ISSUE', 'UPDATE', 'RETIRE'].includes(data.op)) throw new Problem('Choose a supported action.')
    if (!w.live) return res.status(201).json(await w.write(data))
    const ready = Promise.withResolvers<any>()
    const done = w.write(data, ready.resolve).catch(error => {
      if (error instanceof WriteRefused && error.code === 'wallet-build-failed') {
        if (error.message.includes('Publication cancelled.'))
          throw new Problem('Publication cancelled. Nothing sent.', 409)
        if (error.message.includes('outside the configured budget'))
          throw new Problem('The wallet fee or outputs did not match the agreed limits. Nothing sent.', 409)
        throw new Problem(
          'The wallet could not prepare this entry. Ask your operator to check spendable funds and network fees.',
          409
        )
      }
      throw error
    })
    const result = await Promise.race([done, ready.promise.then(quote => ({ quote }))])
    if (!('quote' in result)) return res.json(result)
    approval = { id: result.quote.id, done }
    done
      .finally(() => {
        if (approval?.done === done) approval = undefined
      })
      .catch(() => {})
    res.status(202).json(result)
  })
  app.post('/api/decision', async (req, res) => {
    const { id, txid, approve } = req.body
    const current = approval
    if (!current || id !== current.id || typeof approve !== 'boolean')
      throw new Problem('This approval has expired.', 409)
    w.decide(id, txid, approve)
    if (!approve) {
      try {
        await current.done
      } catch (error) {
        if (!(error instanceof Problem && error.message.startsWith('Publication cancelled.'))) throw error
      }
      return res.json({ cancelled: true })
    }
    res.json(await current.done)
  })
  app.post('/api/reconcile', async (req, res) => res.json(await w.reconcile(req.body.id)))
  app.get('/api/checks', async (_, res) => res.json(await w.records.list('check')))
  app.post('/api/brc280', async (req, res) => res.json(await practiceSnapshot(w, req.body.id, req.body.tip)))
  app.post('/api/check', async (req, res) => {
    const id = req.body.id
    const record = await w.get(id)
    const tip = record.states.at(-1)!.txid
    const key = 'check:' + id
    try {
      const { code, ...result } = await w.inspect(id)
      if (result.tip !== tip || (await w.get(id)).states.at(-1)!.txid !== tip)
        throw new Problem('Passport changed during verification. Check again.', 409)
      const { printable, ...details } = result
      const summary = { ...details, labelBlocked: w.live && w.network === 'main' && !printable }
      await w.records.save(key, summary)
      res.json(req.body.summary === true ? summary : { ...summary, printable, svg: code ? svg(code) : null })
    } catch (error) {
      await w.records.save(key, {
        subject: id,
        tip,
        checked: new Date().toISOString(),
        publicCheck: error instanceof Problem && error.status === 409 ? 'review' : 'unavailable'
      })
      throw error
    }
  })
  app.post('/api/evidence', async (req, res) => {
    const result = bundleFor(await w.get(req.body.id), w.network)
    if (Buffer.byteLength(JSON.stringify(result)) > 6_000_000)
      throw new Problem('This file exceeds the mobile import limit.')
    res.json(result)
  })
  app.get('/body.ttf', (_, res) =>
    res.sendFile(resolve('../node_modules/@expo-google-fonts/geist/400Regular/Geist_400Regular.ttf'))
  )
  app.get('/heading.ttf', (_, res) =>
    res.sendFile(resolve('../node_modules/@expo-google-fonts/outfit/600SemiBold/Outfit_600SemiBold.ttf'))
  )
  app.get('/logo.png', (_, res) => res.sendFile(resolve('../assets/passcheck.png')))
  app.get('/csv-parser.js', (_, res) => res.sendFile(resolve('node_modules/csv-parse/dist/esm/sync.js')))
  app.use(express.static(resolve('public')))
  app.use((err: any, _req: any, res: any, _next: any) => {
    if (err instanceof Problem) return res.status(err.status).json({ error: err.message })
    if (err.type === 'entity.too.large' || err.type === 'entity.parse.failed')
      return res.status(400).json({ error: 'Invalid request.' })
    console.error('Operation stopped', err.name, err.code ?? '')
    res.status(422).json({
      error: 'Could not complete the operation. Refresh the journal before retrying. Keep the original request ID.'
    })
  })
  return app
}

if (import.meta.url === pathToFileURL(process.argv[1]!).href) {
  const port = Number(process.env.PORT ?? 4178)
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw Error('Invalid port')
  const origin = 'http://127.0.0.1:' + port
  const w = await workspace(process.env, resolve('data/drafts.sqlite'))
  const server = application(w, origin, process.env.ISSUER_ACCESS_TOKEN, process.env).listen(port, '127.0.0.1', () =>
    console.log('Passcheck Studio · ' + (w.live ? w.network + ' network' : 'local drafts') + ' · ' + origin)
  )
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => void w.close()))
}
