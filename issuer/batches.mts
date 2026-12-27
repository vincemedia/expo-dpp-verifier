import { parse } from 'csv-parse/sync'
import { createHash } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { describeEvent, eventLabel } from '../src/lifecycle.ts'
import { clean, type workspace } from './workspace.mts'
import { Problem } from './publishing.mts'

export type Studio = Awaited<ReturnType<typeof workspace>>
type Catalogue = Awaited<ReturnType<Studio['list']>>
type Row = { gtin: string; serial: string; model: Record<string, any>; kind?: string; note?: string; tip?: string }
type Batch = { id: string; digest: string; created: string; source: 'operator' | 'integration'; rows: Row[] }
const hash = (value: string) => createHash('sha256').update(value).digest('hex')
const fields = [
  'gtin',
  'serial',
  'reference',
  'name',
  'category',
  'material',
  'careNote',
  'manufacturer',
  'manufacturerContact',
  'modelIdentifier',
  'guarantee',
  'kind',
  'note',
  'tip'
]
function csvRows(csv: string) {
  let rows: string[][]
  try {
    rows = parse(csv, { bom: true, skip_empty_lines: true, max_record_size: 4096, to: 102 })
  } catch {
    throw new Problem('Check CSV quotes and the number of columns in each row.')
  }
  const keys = rows.shift()?.map(k => k.trim()) ?? []
  if (!keys.includes('serial') || keys.some(k => !fields.includes(k)) || new Set(keys).size !== keys.length)
    throw new Problem('Use the template headers once each, including serial.')
  return rows.map(row => Object.fromEntries(keys.map((k, i) => [k, row[i]])))
}
const validId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(id)
const identity = (row: { gtin?: string; serial: string }) => row.gtin + '/' + row.serial
function normalize(input: unknown) {
  if (
    !input ||
    typeof input !== 'object' ||
    Array.isArray(input) ||
    Object.entries(input).some(([k, v]) => !fields.includes(k) || typeof v !== 'string')
  )
    throw new Problem('Use only the supported fields and supply values as text.')
  return Object.fromEntries(
    Object.entries(input)
      .filter(([, v]) => v !== '')
      .sort(([a], [b]) => a.localeCompare(b))
  ) as Record<string, string>
}
function at<T>(i: number, fn: () => T) {
  try {
    return fn()
  } catch (e) {
    if (e instanceof Problem) throw new Problem('Row ' + (i + 1) + ' · ' + e.message, e.status)
    throw e
  }
}
export async function stage(w: Studio, body: any, source: Batch['source']) {
  const id = body?.batchId
  if (
    !validId(id) ||
    Object.keys(body).some(k => !['batchId', 'csv', 'rows'].includes(k)) ||
    'csv' in body === 'rows' in body
  )
    throw new Problem('Supply a batchId (1–64 letters, digits, _ or -) and either csv or rows.')
  const raw: unknown[] = typeof body.csv === 'string' ? csvRows(body.csv) : body.rows
  if (!Array.isArray(raw) || !raw.length || raw.length > 100) throw new Problem('Include 1–100 items per batch.')
  const inputs = raw.map((value, i) => at(i, () => normalize(value)))
  const digest = hash(JSON.stringify([source, inputs]))
  const key = 'batch:' + id
  const existing = async () => {
    const saved = await w.records.get<Batch>(key)
    if (saved && saved.digest !== digest) throw new Problem('Batch ID already used for different data.', 409)
    return saved
  }
  const saved = await existing()
  if (saved) return saved
  const catalog = await w.list()
  const models = new Map(catalog.models.map(m => [m.gtin, m]))
  const seen = new Set<string>()
  const rows = inputs.map((input, i) =>
    at(i, () => {
      const { serial, kind, note, tip } = input
      if (!serial || !/^[a-zA-Z0-9._-]{1,20}$/.test(serial) || ['.', '..'].includes(serial))
        throw new Problem('Check the serial number. Use 1–20 letters, digits, dots, underscores or hyphens.')
      let model
      if (input.reference) {
        if (input.gtin || kind) throw new Problem('Use a reference for new products or a GTIN for existing products.')
        model = w.prepareModel(input)
        if (models.has(model.gtin) && !isDeepStrictEqual(model, models.get(model.gtin)))
          throw new Problem('Product details differ for this GTIN.')
        models.set(model.gtin, model)
      } else {
        if (Object.keys(input).some(k => !['serial', 'gtin', 'kind', 'tip', 'note'].includes(k)))
          throw new Problem('Provide a reference with new product details.')
        model = models.get(input.gtin)
        if (!model) throw new Problem('Choose a known GTIN or provide a new product reference and details.')
      }
      const row: Row = { gtin: model.gtin, serial, model }
      const key = identity(row)
      if (seen.has(key)) throw new Problem('Duplicate GTIN and serial in this batch.')
      seen.add(key)
      const item = catalog.items.find(x => identity(x) === key)
      if (kind) {
        if (!eventLabel(kind) && kind !== 'retirement') throw new Problem('Unknown lifecycle event.')
        if (!item || item.tip !== tip || ['pending', 'retired'].includes(item.status))
          throw new Problem('Use the latest tip of an active passport.', 409)
        return { ...row, kind, tip, note: clean(note, 240, 'public event description') }
      }
      if (tip || note) throw new Problem('Supply a lifecycle kind with an event.')
      if (item) throw new Problem('This item already has a passport.', 409)
      return row
    })
  )
  await w.records.save(key, { id, source, created: new Date().toISOString(), digest, rows }, true)
  return (await existing())!
}
function state(row: Row, c: Catalogue) {
  const item = c.items.find(i => identity(i) === identity(row))
  const model = c.models.find(m => m.gtin === row.gtin)
  if (model && !isDeepStrictEqual(model, row.model)) return 'changed'
  if (!row.kind) return item ? 'exists' : 'ready'
  if (!item) return 'changed'
  if (item.tip === row.tip && !['pending', 'retired'].includes(item.status)) return 'ready'
  const index = item.events.findIndex(e => e.id === row.tip)
  const next = item.events[index + 1]
  return index >= 0 &&
    next &&
    (row.kind === 'retirement' ? next.op === 'RETIRE' : next.kind === row.kind) &&
    next.note === describeEvent(row)
    ? 'exists'
    : 'changed'
}
export async function batches(w: Studio) {
  const c = await w.list()
  return (await w.records.list<Batch>('batch'))
    .sort((a, b) => b.created.localeCompare(a.created))
    .map(({ digest, ...b }) => ({ ...b, rows: b.rows.map(row => ({ ...row, state: state(row, c) })) }))
}
// Resolve the immutable proposal again on the server. No import has signing privileges.
export async function proposal(w: Studio, id: string, index: number) {
  const batch = validId(id) && (await w.records.get<Batch>('batch:' + id))
  if (!batch || !Number.isInteger(index) || !batch.rows[index]) throw new Problem('Unknown batch row.')
  const row = batch.rows[index]!
  const c = await w.list()
  if (state(row, c) !== 'ready') throw new Problem('This row changed. Refresh the batch before continuing.', 409)
  const { gtin, serial, model, kind, tip, note } = row
  if (kind) {
    const item = c.items.find(i => identity(i) === identity(row))!
    return {
      op: kind === 'retirement' ? 'RETIRE' : 'UPDATE',
      id: item.id,
      kind,
      note,
      tip,
      careNote: item.payload.careNote
    }
  }
  if (!c.models.some(m => m.gtin === gtin)) await w.model({ ...model, material: model.materials[0].material })
  return { op: 'ISSUE', gtin, serial, requestId: hash(JSON.stringify(['batch', id, index])) }
}
