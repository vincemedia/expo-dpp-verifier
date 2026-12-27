import { records } from './records.mts'
import { describeEvent, eventLabel } from '../src/lifecycle.ts'
import { DatabaseSync } from 'node:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname, isAbsolute } from 'node:path'
import { Transaction } from '@bsv/sdk'
import { findDppOutputs } from '@bsv/dpp-protocol'
import { deflateRawSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { loadConfig } from './.engine/src/config.js'
import { openPlatform } from './.engine/src/platform.js'
import { mintPassportId, productGtin } from './.engine/src/identifiers.js'
import { startWorker } from './.engine/src/worker.js'
import { isInterrupted, type PassportRecord } from './.engine/src/store.js'
import { approvedSend, observed, policy, quotation, Problem } from './publishing.mts'
import { sources } from '../src/sources.ts'
import { core, outcome, verify, statusOf, replayEvidence } from '../src/verify.ts'

const demoHost = 'draft.passcheck.invalid'
const brandId = 'business'
const profile = 'general@2'
export const clean = (input: unknown, max: number, field: string) => {
  if (
    typeof input !== 'string' ||
    !input.trim() ||
    input.length > max ||
    /[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/.test(input)
  )
    throw new Problem('Check ' + field + ' (1–' + max + ' characters).')
  return input.trim()
}
export function settings(env: NodeJS.ProcessEnv) {
  const live = env.PASSCHECK_MODE === 'publish'
  if (!live) {
    if (env.PASSCHECK_MODE && env.PASSCHECK_MODE !== 'draft') throw new Problem('Unknown workspace mode.')
    return loadConfig({ NETWORK: 'test', PASSPORT_HOST: demoHost, SPEND_CAP_SATOSHIS: '10000000' })
  }
  const network = env.BSV_NETWORK === 'mainnet' ? 'main' : env.BSV_NETWORK === 'testnet' ? 'test' : null
  if (!network || (env.NETWORK && env.NETWORK !== network) || env.LIVE_PUBLISHING !== 'true' || env.DPP_TEST_WALLET)
    throw new Problem('Set a matching BSV_NETWORK and LIVE_PUBLISHING explicitly. No test wallet is allowed.')
  const host = env.PASSPORT_HOST ?? ''
  if (!/^(?:[a-z0-9][a-z0-9-]*\.)+[a-z]{2,}$/.test(host) || /\.(invalid|local|example|test)$/.test(host))
    throw new Problem('Set a dedicated public passport hostname.')
  if (
    network === 'main' &&
    (!/^[0-9]{6,12}$/.test(env.GS1_PREFIX ?? '') || env.GS1_PREFIX!.startsWith('952') || !env.WOC_API_KEY)
  )
    throw new Problem('Mainnet requires a licensed prefix and a header service key.')
  if (network === 'test' && env.GS1_PREFIX && env.GS1_PREFIX !== '952')
    throw new Problem('Use demonstration items on Testnet.')
  if (env.GS1_BRAND_ALLOCATIONS || env.INDEX_URL !== sources[network].index || env.ARC_URL)
    throw new Problem('Use the selected public Passcheck index and one business prefix.')
  for (const key of ['MONGO_URL', 'MONGO_DB', 'WALLET_FILE', 'SPEND_CAP_SATOSHIS', 'ISSUER_NAME', 'ISSUER_CONTACT'])
    if (!env[key]?.trim()) throw new Problem('Missing ' + key)
  if (!isAbsolute(env.WALLET_FILE!)) throw new Problem('Use an absolute wallet database path.')
  const secrets = ['ISSUER_ACCESS_TOKEN', 'BRAND_ROOT_SECRET', 'MANAGED_IDENTITY_SECRET', 'WALLET_ROOT_KEY'].map(
    k => env[k]
  )
  if (secrets.some(s => !s || s.trim().length < 32) || new Set(secrets).size !== secrets.length)
    throw new Problem('Set separate operator and wallet secrets outside the project.')
  const config = loadConfig({ ...env, NETWORK: network })
  if (!Number.isSafeInteger(config.spendCapSatoshis) || config.spendCapSatoshis < 1)
    throw new Problem('Invalid daily spend limit.')
  return config
}

function fields(data: any) {
  const payload: Record<string, unknown> = {
    name: clean(data.name, 90, 'product name'),
    category: clean(data.category, 64, 'category'),
    materials: [{ part: 'Main material', material: clean(data.material, 160, 'material') }],
    careNote: clean(data.careNote, 480, 'care instructions')
  }
  if (data.modelIdentifier) payload.modelIdentifier = clean(data.modelIdentifier, 64, 'model')
  if (data.guarantee != null && data.guarantee !== '') {
    const n = Number(data.guarantee)
    if (!Number.isInteger(n) || n < 0 || n > 1200) throw new Problem('Enter the guarantee in whole months.')
    payload.guarantee = n
  }
  return payload
}
export function bundleFor(r: PassportRecord, network: 'test' | 'main') {
  if (!r.states.length || r.states.some(isInterrupted))
    throw new Problem('The latest write still needs reconciliation.', 409)
  return {
    format: 'passcheck-1',
    subject: r.passportId,
    network,
    records: r.states.map(({ beef, outputIndex }) => ({ beef, outputIndex }))
  }
}
export function draftCode(bundle: ReturnType<typeof bundleFor>) {
  if (!bundle.subject.startsWith('https://' + demoHost + '/01/') || bundle.network !== 'test')
    throw new Problem('Only local drafts use preview codes.')
  const raw = JSON.stringify(bundle)
  if (Buffer.byteLength(raw) > 12000) return
  const code = 'PCD1:' + deflateRawSync(raw).toString('base64')
  return code.length <= 2200 ? code : undefined
}
export function printAllowed(
  record: PassportRecord,
  checked: Awaited<ReturnType<typeof verify>>,
  network: 'test' | 'main'
) {
  return (
    network === 'main' &&
    checked.network === network &&
    checked.subject === record.passportId &&
    record.status === 'active' &&
    record.states.length === checked.entries.length &&
    record.states.every(
      (s, i) =>
        s.network === 'accepted' && s.txid === checked.entries[i]?.id && s.outputIndex === checked.entries[i]?.out
    ) &&
    outcome(checked) === 'passed' &&
    statusOf(checked, 'schema') === 'pass' &&
    checked.report.observations.latestState === 'observed' &&
    checked.entries.at(-1)?.op !== 'RETIRE'
  )
}
function eventData(entry: PassportRecord['states'][number]) {
  if (entry.op !== 'UPDATE' && entry.op !== 'RETIRE') return
  const output = findDppOutputs(Transaction.fromHex(entry.rawTx)).find(o => o.outputIndex === entry.outputIndex)
  if (!output) throw new Problem('This journal entry is missing its passport output.')
  const data = JSON.parse(output.state.eventData)
  return data ?? {}
}
export function eventNote(entry: PassportRecord['states'][number]) {
  const note = describeEvent(eventData(entry) ?? {})
  return typeof note === 'string' ? note : undefined
}
function view(r: PassportRecord) {
  const tip = r.states.at(-1)!
  const pending = r.states.some(isInterrupted)
  return {
    id: r.passportId,
    gtin: r.passportId.split('/')[4],
    serial: decodeURIComponent(r.passportId.split('/').at(-1)!),
    status: pending
      ? 'pending'
      : r.status === 'retired'
        ? 'retired'
        : tip.network === 'dry-run'
          ? 'draft'
          : r.states.every(s => s.proofPushed)
            ? 'indexed'
            : 'publishing',
    payload: JSON.parse(tip.payloadPublic),
    tip: tip.txid,
    events: r.states.map(s => {
      const data = eventData(s)
      const note = describeEvent(data ?? {})
      return {
        kind: eventLabel(data?.kind) ? String(data.kind) : undefined,
        op: s.op,
        note: typeof note === 'string' ? note : undefined,
        time: s.timestamp,
        id: s.txid,
        network: s.network,
        index: s.index,
        proof: s.proofPushed === true
      }
    })
  }
}

export async function workspace(env: NodeJS.ProcessEnv, filename: string) {
  const config = settings(env)
  const live = config.livePublishing,
    network = config.network
  const platform = await openPlatform({ config, mode: live ? 'live' : 'test', log: () => {} })
  const { store, writer, parties, wallet, index } = platform
  const brand = parties.brand(brandId)
  const allocation = { host: config.passportHost, prefix: config.gs1Prefix }
  let db: DatabaseSync | undefined
  try {
    if (live) {
      if (
        !platform.db ||
        wallet.kind !== 'toolbox' ||
        platform.devIndex ||
        (await index.health()).network !== network ||
        !(await index.publisherKeys()).includes(wallet.identityKey)
      )
        throw new Problem('Live storage, wallet or publisher admission is unavailable.')
      const identity = platform.db.collection('passcheck_identity')
      await identity.createIndex({ name: 1 }, { unique: true })
      await platform.db.collection('passcheck_models').createIndex({ gtin: 1 }, { unique: true })
      const binding = {
        network,
        host: allocation.host,
        prefix: allocation.prefix,
        issuer: brand.identityKey,
        publisher: wallet.identityKey
      }
      const saved = await identity.findOneAndUpdate(
        { name: 'operator' },
        { $setOnInsert: binding },
        { upsert: true, returnDocument: 'after' }
      )
      if (!saved || Object.entries(binding).some(([k, v]) => saved[k] !== v))
        throw new Problem('This database belongs to another issuer, network or wallet.')
    }
    if (!live) {
      mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
      db = new DatabaseSync(filename)
      db.exec(
        'CREATE TABLE IF NOT EXISTS items (id TEXT PRIMARY KEY, snapshot TEXT NOT NULL); CREATE TABLE IF NOT EXISTS models (gtin TEXT PRIMARY KEY, snapshot TEXT NOT NULL)'
      )
      for (const row of db.prepare('SELECT snapshot FROM items').all()) {
        const item = JSON.parse(String(row.snapshot)) as PassportRecord
        await store.savePassport(item)
        for (const entry of item.states) {
          const result = await index.announce([...Buffer.from(entry.sentBeef ?? entry.beef, 'base64')])
          if (!['admitted', 'duplicate'].includes(result))
            throw new Problem('Draft index could not restore a signed entry. Preserve the journal.')
        }
      }
    }
    const worker = live ? startWorker({ store, writer, index, log: () => {}, intervalMs: 60000 }) : undefined
    let review: any, decision: ((ok: boolean) => void) | undefined
    let busy = false
    const adapter = wallet.adapter
    let authorised: { txid: string; cost: number } | undefined
    if (live) {
      const send = adapter.send.bind(adapter)
      adapter.send = async built => {
        if (!authorised || authorised.txid !== built.txid || built.tx.id('hex') !== authorised.txid)
          throw new Problem('This transaction has no matching approval.')
        // Reserve the reviewed fee plus one satoshi before posting. The reference
        // journal deduplicates by txid, including after an ambiguous response.
        const satoshis = authorised.cost
        authorised = undefined
        await store.recordSpend({ txid: built.txid, satoshis, at: new Date().toISOString() })
        return approvedSend(network, built, () => send(built))
      }
      adapter.observed = id => observed(network, id)
    }
    const models = async () =>
      live
        ? platform
            .db!.collection('passcheck_models')
            .find({ brandId }, { projection: { _id: 0 } })
            .toArray()
        : db!
            .prepare('SELECT snapshot FROM models')
            .all()
            .map(row => JSON.parse(String(row.snapshot)))
    const get = async (id: string) => {
      if (typeof id !== 'string' || id.length > 512 || !id.startsWith('https://' + allocation.host + '/01/'))
        throw new Problem('Choose a passport from this workspace.', 400)
      const item = await store.getPassport(id)
      if (!item || item.brandId !== brandId || !item.states.length) throw new Problem('Passport not found.', 404)
      return item
    }
    function prepareModel(data: any) {
      const reference = clean(data.reference, 14, 'item reference')
      if (
        !new RegExp('^\\d{' + (12 - allocation.prefix.length) + '}$').test(reference) &&
        !(network === 'main' && /^\d{14}$/.test(reference))
      )
        throw new Problem('Enter the item reference digits for your prefix.')
      let gtin
      try {
        gtin = productGtin(allocation, brandId, reference)
      } catch {
        throw new Problem('Check the GTIN, check digit and licensed prefix.')
      }
      const model = {
        brandId,
        gtin,
        reference,
        ...fields(data),
        manufacturer: clean(live ? env.ISSUER_NAME : data.manufacturer, 120, 'manufacturer'),
        manufacturerContact: clean(live ? env.ISSUER_CONTACT : data.manufacturerContact, 160, 'public business contact')
      }

      return model
    }
    const api = {
      records: records(db, platform.db),
      prepareModel,
      network,
      live,
      host: config.passportHost,
      async list() {
        return {
          live,
          network,
          host: config.passportHost,
          prefix: config.gs1Prefix,
          issuer: brand.identityKey,
          business: live ? env.ISSUER_NAME : 'Sample workshop',
          contact: live ? env.ISSUER_CONTACT : 'hello@workshop.example',
          items: (await store.listPassports({ brandId })).filter(r => r.states.length).map(view),
          models: await models(),
          busy,
          ...(live && { budget: config.spendCapSatoshis })
        }
      },
      async model(data: any) {
        const model = prepareModel(data)
        const { gtin } = model
        if (live) {
          const result = await platform
            .db!.collection('passcheck_models')
            .updateOne({ gtin, brandId }, { $setOnInsert: model }, { upsert: true })
          if (!result.upsertedCount) throw new Problem('That product number is already in the catalogue.', 409)
        } else if (!db!.prepare('INSERT OR IGNORE INTO models VALUES (?,?)').run(gtin, JSON.stringify(model)).changes)
          throw new Problem('That product number is already in the catalogue.', 409)
        return model
      },
      async write(data: any, ready?: (quote: any) => void) {
        if (busy) throw new Problem('Finish the current operation first.', 409)
        busy = true
        const build = adapter.build
        try {
          if (live) {
            if (!ready || data.confirmNetwork !== network) throw new Problem('Confirm the publication network.')
            const rate = await policy(network)
            const recent = await platform.db!.collection('spends').countDocuments({
              at: { $gte: new Date(Date.now() - 60000).toISOString() }
            })
            if (recent >= 10) throw new Problem('Limit of 10 publications per minute. Try again shortly.', 429)
            const remaining = Math.min(
              2000,
              config.spendCapSatoshis - (await store.spentSince(new Date(Date.now() - 86400000).toISOString()))
            )
            adapter.build = async args => {
              const built = await build.call(adapter, args)
              try {
                const quote = quotation(built, rate, remaining, args.lockingScript.toHex())
                const accepted = await new Promise<boolean>(resolve => {
                  const timer = setTimeout(() => decision?.(false), 90000)
                  decision = yes => {
                    clearTimeout(timer)
                    decision = undefined
                    review = undefined
                    resolve(yes)
                  }
                  review = quote
                  ready({ ...quote, network, id: quote.id, subject: args.passportId, op: data.op })
                })
                if (!accepted) throw new Problem('Publication cancelled. No broadcast requested.', 409)
                authorised = { txid: quote.txid, cost: quote.fee + 1 }
                return built
              } catch (err) {
                await adapter.discard(built)
                throw err
              }
            }
          }
          let result
          if (data.op === 'ISSUE') {
            const model = (await models()).find(m => m.gtin === data.gtin)
            if (!model) throw new Problem('Choose a product first.')
            const serial = clean(data.serial, 20, 'serial number')
            if (serial !== data.serial || !/^[-A-Za-z0-9_.]{1,20}$/.test(serial) || ['.', '..'].includes(serial))
              throw new Problem('Use 1–20 letters, digits, dots, underscores or hyphens for the serial.')
            const { gtin, reference, brandId: owner, ...details } = model
            const id = mintPassportId(allocation, reference, serial, brandId)
            const operationId = clean(data.requestId, 64, 'request ID')
            if (!/^[A-Za-z0-9_-]+$/.test(operationId)) throw new Problem('Invalid request ID.')
            const scope = brandId + '-' + network + '-' + wallet.identityKey
            const requestDigest = createHash('sha256').update(id).digest('hex')
            const prior = await store.getRegistration(scope, operationId)
            if (prior) {
              if (prior.passportId !== id) throw new Problem('Request ID already used.', 409)
              return view(prior)
            }
            if (await store.getPassport(id))
              throw new Problem('This serial already has a passport for this product. Open it to add an update.', 409)
            if (live && (await index.lineage(id)).length > 0)
              throw new Problem('Already present on the public index.', 409)
            result = await writer.issue({
              brandId,
              brand,
              passportId: id,
              profile,
              registration: {
                scope,
                operationId,
                requestDigest,
                itemReference: reference,
                network,
                wallet: wallet.kind,
                publisher: wallet.identityKey,
                profile
              },
              payload: {
                ...(network === 'test' && {
                  notice: 'Demonstration record: no real product stands behind this passport.'
                }),
                profile: 'general',
                profile_version: 2,
                ...details,
                serialNumber: serial
              },
              ownerFields: {}
            })
          } else {
            const record = await get(data.id)
            if (view(record).tip !== data.tip)
              throw new Problem('A newer entry exists. Refresh and review it first.', 409)
            if (record.status === 'retired' || record.states.some(isInterrupted))
              throw new Problem('This passport is retired or has an unresolved write.', 409)
            const note = clean(data.note, 240, 'public event description')
            if (data.op === 'UPDATE') {
              if (record.states.length >= 99) throw new Problem('The final entry is reserved for retirement.')
              if (data.kind && !eventLabel(data.kind)) throw new Problem('Unsupported lifecycle event.')
              const current = view(record).payload
              result = await writer.update({
                record,
                actor: brand,
                payload: { ...current, careNote: clean(data.careNote, 480, 'care instructions') },
                eventData: { note, ...(data.kind && { kind: data.kind }) }
              })
            } else if (data.op === 'RETIRE') result = await writer.retire({ record, actor: brand, reason: note })
            else throw new Problem('Unknown operation.')
          }
          if (!live)
            db!
              .prepare('INSERT OR REPLACE INTO items VALUES (?,?)')
              .run(result.record.passportId, JSON.stringify(result.record))
          return view(result.record)
        } finally {
          adapter.build = build
          authorised = undefined
          busy = false
        }
      },
      decide(id: string, txid: string, yes: boolean) {
        if (!decision || review?.id !== id || review?.txid !== txid)
          throw new Problem('Expired or mismatched approval.', 409)
        decision(yes)
      },
      get,
      async reconcile(id: string) {
        if (!live || busy) throw new Problem('Refresh after the current operation finishes.', 409)
        const record = await get(id)
        const tip = record.states.at(-1)!
        if (!isInterrupted(tip)) return view(record)
        if (!(await observed(network, tip.txid)))
          throw new Problem(
            'No independent network confirmation yet. Keep the original transaction and check later.',
            409
          )
        return view(await writer.resolveInterrupted(record, tip.txid, 'sent'))
      },
      async inspect(id: string) {
        const record = await get(id)
        const bundle = bundleFor(record, network)
        const ac = new AbortController()
        const report = live
          ? await verify(id, network, ac.signal, undefined, undefined, { exact: true })
          : await replayEvidence(bundle, ac.signal)
        const matches =
          record.states.length === report.entries.length &&
          record.states.every((e, i) => e.txid === report.entries[i]?.id && e.outputIndex === report.entries[i]?.out)
        if (!matches) throw new Problem('The returned history differs from the journal. Labels are blocked.', 409)
        const ok =
          ['actorSignatures', 'linkage', 'recordEncoding', 'subjectBinding', 'schema'].every(
            k => statusOf(report, k as any) === 'pass'
          ) && outcome(report) !== 'failed'
        const printable = live && printAllowed(record, report, network)
        return {
          tip: record.states.at(-1)!.txid,
          printable,
          checked: report.report.checkedAt,
          ok,
          publicCheck: live ? outcome(report) : 'offline',
          authority: statusOf(report, 'issuerAuthority'),
          issuerRevoked: report.issuerRevoked,
          code: printable ? id : !live && ok ? draftCode(bundle) : undefined,
          checks: [...core, 'schema' as const].map(name => [name, statusOf(report, name)]),
          subject: id
        }
      },
      async close() {
        decision?.(false)
        worker?.stop()
        db?.close()
        await platform.close()
      }
    }
    return api
  } catch (err) {
    db?.close()
    await platform.close()
    throw err
  }
}
