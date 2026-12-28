import { mappingForm, mapCatalogue } from './mapping.js'
import {
  readiness,
  guide as draftGuide,
  practiceStep,
  sampleSerial,
  matchesPhone,
  phoneForm,
  exampleReference
} from './walkthrough.js'
const confirmed = tip => sessionStorage.getItem('practice:' + tip) === 'matched'
import { dashboard } from './dashboard.js'
import { h, btn, icon, pairs, info, fmt, kinds, tag } from './ui.js'
import { inbox, batchView, sampleSheet } from './imports.js'
const $ = s => document.querySelector(s)
const app = $('#app'),
  modal = $('#dialog')
let data,
  token = '',
  query = '',
  tab = 'items',
  selected,
  inspection,
  working = false,
  errTimer
const field = (key, label, value = '', help = '', max = 90, wide = false) =>
  `<label class="${wide ? 'wide' : ''}">${label}<input name="${key}" maxlength="${max}" ${['modelIdentifier', 'guarantee'].includes(key) ? '' : 'required'} value="${h(value)}" ${key === 'guarantee' ? 'type="number" min="0" max="1200"' : ''}>${help ? `<small>${h(help)}</small>` : ''}</label>`
const notes = (name, label, value = '', max = 480) =>
  `<label class="wide">${label}<textarea name="${name}" required maxlength="${max}">${h(value)}</textarea></label>`
const heading = (title, desc, action = '') =>
  `<div class="row title"><div><div class="tag">${h(data.business)}</div><h1 tabindex="-1">${h(title)}</h1><p>${h(desc)}</p></div>${action}</div>`
const back = () => btn('home', 'Catalogue', 'plain', 'back')
const safety = () =>
  `<div class="notice">${data.live ? `Publishing on ${data.network === 'main' ? 'Mainnet' : 'Testnet'} is permanent. A separate approval is required for every transaction.` : 'Draft mode uses public test keys and fictional items. Nothing is sent to the public network.'} Leave out personal and confidential details.</div>`
async function api(path, body) {
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: {
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(body ? { 'Content-Type': 'application/json' } : {})
    },
    body: body ? JSON.stringify(body) : undefined,
    redirect: 'error',
    signal: AbortSignal.timeout(60000)
  })
  const result = await res.json()
  if (!res.ok) {
    if (res.status === 401) {
      token = ''
      app.innerHTML = `<form class="card landing" id="auth"><h1>Operator access</h1><p>Use your private Studio token. It stays in this tab until you reload.</p><label>Operator token<input type="password" name="token" autocomplete="off" required></label><div class="actions"><button>Unlock Studio</button></div></form>`
      $('#mode').textContent = 'Locked'
    }
    throw Error(result.error || 'Try refreshing the workspace.')
  }
  return result
}
function error(e) {
  if (modal.open) {
    const area = modal.querySelector('.inline-error')
    area.textContent = e.message
    return
  }
  const area = $('#error')
  area.textContent = e.message
  area.hidden = false
  clearTimeout(errTimer)
  errTimer = setTimeout(() => (area.hidden = true), 7200)
}
async function load() {
  data = await api('workspace')
  $('#mode').textContent = data.live ? (data.network === 'main' ? 'Mainnet · Live' : 'Testnet · Live') : 'Draft mode'
  $('#mode').className = 'pill ' + (data.live ? 'indexed' : 'draft')
}
function render(html) {
  app.innerHTML = html
  window.scrollTo(0, 0)
  app.querySelector('h1')?.focus({ preventScroll: true })
}
const art = `<svg aria-hidden="true" viewBox="0 0 180 215">
<circle cx="97" cy="104" r="82" fill="#ffffff0f" stroke="#88acff" stroke-dasharray="3 7"/>
<g transform="rotate(-12 90 108)"><rect x="30" y="34" width="118" height="151" rx="18" fill="#7295ff"/><rect x="38" y="27" width="118" height="151" rx="18" fill="#f3f6ff"/><path d="M56 48h75M56 58h43" stroke="#91aaf9" stroke-width="6" stroke-linecap="round"/>
<path d="M59 86l32-16 32 16v37l-32 16-32-16z" fill="#c6d6ff" stroke="#3253e7" stroke-width="4"/><path d="M59 86l32 17 32-17M91 103v36M75 78l32 17v15" fill="none" stroke="#3253e7" stroke-width="4"/>
<path d="M56 154h64" stroke="#aac0fd" stroke-width="6" stroke-linecap="round"/></g>
<circle cx="137" cy="156" r="31" fill="#89f0cd" stroke="#263cbf" stroke-width="4"/>
<path d="M123 156l10 10 18-21" fill="none" stroke="#164080" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`
function home() {
  selected = inspection = undefined
  const empty = data.models.length === 0
  const guide = !data.live
    ? draftGuide(data, confirmed)
    : `<aside class="card"><h2>From product to label</h2><ol class="steps">${[
        ['Save a product', 'Add public details once for every item in the range.'],
        ['Give each item its own passport', 'Use the serial on the item. Different serials have separate histories.'],
        [
          'Check in Passcheck',
          data.live
            ? 'Run the public checks before printing labels.'
            : 'Scan the preview QR with the mobile app or open the evidence file.'
        ]
      ]
        .map(
          ([title, desc], i) =>
            `<li><span class="num">${i + 1}</span><div><strong>${title}</strong><p>${desc}</p></div></li>`
        )
        .join('')}</ol>${btn('help', 'Publication requirements', 'plain', 'check')}</aside>`
  const intro = `<section class="hero card"><div><div class="tag">Digital product passports</div><h2>Start with one product</h2><p>Give customers a history they can check, from the first label to the last repair.</p><div class="actions">${btn('add', 'Add a product', '', 'plus')}${data.live ? '' : btn('sample', 'Try an example', 'plain')}</div></div>${art}</section>`
  const stats = [
    ['Products', data.models.length, 'box'],
    ['Passports', data.items.length, 'doc'],
    ['Retired', data.items.filter(i => i.status === 'retired').length, 'time']
  ]
  const content = `<div class="stats">${stats.map(([name, n, k]) => `<div class="stat card"><small>${name}</small><span class="glyph">${icon(k)}</span><b>${n}</b></div>`).join('')}</div>
 <section class="card"><div class="tabs">${['items', 'models'].map((t, i) => `<button data-go="${t}" aria-pressed="${t === tab}">${i ? 'Products' : 'Passports'}</button>`).join('')}</div>
 <input id="search" type="search" aria-label="Search catalogue" placeholder="Search by name, GTIN or serial" value="${h(query)}"><div class="list" id="list"></div></section>`
  render(
    heading(
      'Product passports',
      empty
        ? 'Create, maintain and check your product records.'
        : 'Select a product to add an item, or open a passport to record an event.',
      empty
        ? ''
        : `<div class="row">${btn('add', 'Add product', 'secondary', 'plus')}${btn('pick', 'New passport', '', 'doc')}</div>`
    ) +
      `<div class="grid"><div class="stack">${empty ? intro : content}${safety()}</div><div class="stack"><nav class="card tools" aria-label="Studio tools"><h2>Manage passports</h2>${btn('imports', 'Import & review batches', 'secondary', 'box')}${btn('dashboard', 'Checks & labels', 'secondary', 'check')}</nav>${guide}<div class="card"><div class="tag">Issuer identity</div><h3>${h(data.business)}</h3><p>${data.live ? 'Managed by your organisation' : 'Local practice workspace'}</p><details><summary>View public signing key</summary><p class="mono">${h(data.issuer)}</p><p>Only independent approval can verify an issuer’s identity.</p></details></div></div></div>`
  )
  if (!empty) list()
}
function list() {
  const rows =
    tab === 'items'
      ? [...data.items].sort((a, b) => b.events.at(-1).time.localeCompare(a.events.at(-1).time))
      : data.models
  const entries = rows.filter(i =>
    [i.payload?.name, i.name, i.gtin, i.serial, i.modelIdentifier]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  )
  $('#list').innerHTML =
    entries
      .map(
        i =>
          `<button data-go="${i.id ? 'open:' + data.items.indexOf(i) : 'pick:' + i.gtin}" class="item"><span class="glyph">${icon(i.id ? 'doc' : 'box')}</span><span class="name">${h(i.payload?.name || i.name)}<small>${i.serial ? 'Serial ' + h(i.serial) + ' · ' : ''}${h(i.gtin)}</small></span>${i.status ? tag(i.status) : '<small>Add item</small>'}${icon('right')}</button>`
      )
      .join('') ||
    `<p>${query ? 'No matches. Try a shorter name or serial.' : 'No items yet. Pick a product and add its serial number.'}</p>` +
      btn(query ? 'reset' : 'pick', query ? 'Clear search' : 'Choose product', 'secondary')
}
function model(example) {
  const sample = example && !data.live
  const m = sample
    ? {
        reference: exampleReference,
        name: 'Harbour travel satchel',
        category: 'Luggage',
        manufacturer: 'Fitzroy Workshop',
        manufacturerContact: 'hello@workshop.example',
        material: 'Waxed canvas',
        careNote: 'Wipe with a damp cloth. Air dry away from heat.',
        guarantee: 24,
        modelIdentifier: 'Harbour 14'
      }
    : {}
  render(
    back() +
      heading('Add product', 'Save shared details once. You’ll add individual serials next.') +
      `<div class="grid"><form class="card" id="model"><h2>Product details</h2><div class="fields">
 ${field('name', 'Product name', m.name, '', 90, true)}${field('category', 'Category', m.category, 'For example, luggage or furniture', 64)}${field('modelIdentifier', 'Model (optional)', m.modelIdentifier, '', 64)}
 ${field('reference', data.network === 'main' ? 'Item reference or GTIN-14' : 'Item reference', m.reference, 'Use ' + (12 - data.prefix.length) + ' digits after prefix ' + data.prefix + '. Keep leading zeros.', 14, true)}
 ${data.live ? '' : field('manufacturer', 'Manufacturer', m.manufacturer, '', 120) + field('manufacturerContact', 'Public contact', m.manufacturerContact, 'Business email or website', 160)}
 ${field('material', 'Main material', m.material, '', 160)}${field('guarantee', 'Guarantee in months (optional)', m.guarantee)}${notes('careNote', 'Care instructions', m.careNote)}</div><div class="actions"><button>Save product</button>${btn('home', 'Cancel', 'secondary')}</div></form>
 <div class="stack">${safety()}<aside class="card"><div class="tag">General · Version 2</div><h2>What belongs here?</h2><p>Use this profile for general products. It does not certify compliance with sector rules for batteries or textiles.</p><p>Saving a product does not publish to the blockchain. You can reuse the same product for each new serial.</p></aside></div></div>`
  )
}
function pick(gtin, practice = false) {
  const m = data.models.find(m => m.gtin === gtin)
  if (!m) {
    tab = 'models'
    query = ''
    home()
    $('#search').focus()
    return
  }
  selected = m
  const serial = practice ? sampleSerial(data, m) : ''
  render(
    back() +
      heading('New passport', 'One passport for one physical item.') +
      `<div class="grid"><div class="stack"><form class="card" id="issue"><div class="tag">GTIN ${h(m.gtin)}</div><h2>${h(m.name)}</h2>
 ${field('serial', 'Serial number', serial, '1–20 letters, digits, dots, underscores or hyphens. Case matters.', 20, true)}
 <p class="mono" id="preview">${serial ? h('https://' + data.host + '/01/' + m.gtin + '/21/' + serial) : ''}</p><div class="actions"><button>Review passport</button>${btn('pick', 'Change product', 'secondary')}</div></form>${safety()}</div><aside class="card"><h2>What customers will see</h2>${pairs(info(m))}</aside></div>`
  )
  $('input[name=serial]').focus()
}

function detail(item) {
  selected = item
  inspection = undefined
  const pending = item.status === 'pending',
    closed = item.status === 'retired'
  const events = item.events
    .slice()
    .reverse()
    .map(
      e =>
        `<li><span class="glyph">${icon(e.op === 'ISSUE' ? 'doc' : 'time')}</span><div><strong>${{ UPDATE: 'Updated', ISSUE: 'Issued', RETIRE: 'Retired' }[e.op] || 'Entry'}</strong>${e.note ? `<p>${h(e.note)}</p>` : ''}<p>${h(fmt(e.time))}</p><small>${h(e.network)} · ${h(e.index)}${e.proof ? ' · proof delivered' : ''}</small><details><summary>Transaction</summary><p class="mono">${h(e.id)}</p></details></div></li>`
    )
    .join('')
  render(
    back() +
      heading(item.payload.name, 'Serial ' + item.serial + ' · GTIN ' + item.gtin, tag(item.status)) +
      `<div class="grid"><section class="stack"><div class="card"><h2>Public details</h2>${pairs(info(item.payload))}<div class="actions">${closed ? '<p>This passport is retired. No further updates can be signed.</p>' : pending ? btn('reconcile', 'Check publication status', 'secondary') : btn('update', 'Add update', '', 'plus') + btn('retire', 'Retire passport', 'danger')}</div></div>
 <div class="card"><h2>Product journey</h2><ol class="steps">${events}</ol></div>${btn('pick:' + item.gtin, 'Add another serial', 'secondary', 'plus')}</section>
 <aside class="card label" id="label"><div class="tag">${data.live ? 'Public record' : 'Practice only'}</div><h2>${closed ? 'Retirement record' : pending ? 'Check the last write' : data.live ? 'Customer label' : 'Try on your phone'}</h2><p>${pending ? 'The last transaction has no final response. Check it before retrying.' : data.live ? 'Compare this journal with the records a customer would receive.' : 'Check a signed preview without publishing it. Never attach a draft to a real product.'}</p>
 ${pending ? '' : `<div class="actions">${btn('inspect', data.live ? 'Run public checks' : 'Check draft', 'secondary', 'check')}${btn('file', 'Evidence file', 'plain', 'arrow')}</div>`}<p class="mono">${h(item.id)}</p>
 ${data.live || pending || closed ? '' : `<details><summary>BRC-280 practice passport</summary><p>Issue a separate Testnet example from these public details. It starts a new history with simulated funding. Nothing is broadcast.</p><div class="stack">${btn('brc280', 'Save public proof', 'secondary', 'arrow')}${btn('enrol', 'Save setup for your fork', 'plain', 'arrow')}</div><p>Only install setup files made in your own Studio. Both files reuse the same example until this draft changes.</p></details>`}</aside></div>`
  )
}
async function inspect() {
  const item = selected,
    box = $('#label')
  inspection = undefined
  const loading = document.createElement('p')
  loading.className = 'checking'
  loading.setAttribute('role', 'status')
  loading.textContent = data.live ? 'Checking the latest public history…' : 'Checking the draft on this computer…'
  box.prepend(loading)
  let checked
  try {
    checked = await api('check', { id: item.id })
  } catch (error) {
    if (item !== selected || !box.isConnected) return
    // A previous label must not remain available after a failed refresh.
    detail(item)
    throw error
  } finally {
    loading.remove()
  }
  if (item !== selected || !box.isConnected) return
  inspection = checked
  const { printable, svg, ok } = checked
  const checkNames = {
    actorSignatures: 'Author signatures',
    publisherSignatures: 'Publisher permission',
    linkage: 'History links',
    inclusion: 'Public record',
    copies: 'Matching copies',
    schema: 'Product format'
  }
  const msg = printable
    ? 'Public history checked. Customers should compare the serial with the item.'
    : item.status === 'retired'
      ? 'This passport has ended. Its history is still available for review.'
      : data.live
        ? data.network === 'test'
          ? 'Testnet rehearsal only. In Passcheck, choose Testnet under Advanced options and paste the link below.'
          : 'Printing is locked. Check the history, product format and latest public entry before trying again.'
        : !ok
          ? 'This draft could not be verified.'
          : svg
            ? 'Scan with Passcheck or save the QR and choose Use photo. This draft shows a snapshot. Save it again after updates.'
            : 'The history is too large for a preview QR. In Passcheck, choose Enter link → Open an evidence file.'
  const findings = checked.checks
    .map(([name, status]) => {
      const [label, tone] =
        status === 'pass' ? ['Passed', 'good'] : status === 'fail' ? ['Failed', 'bad'] : ['Not checked', 'pending']
      return `<li><span>${h(checkNames[name])}</span><strong class="${tone}">${label}</strong></li>`
    })
    .join('')
  box.innerHTML = `<div class="ticket"><div class="tag">${printable ? 'Product passport' : data.live ? 'Public check · ' + h(checked.publicCheck) : 'Unpublished draft'}</div><h2>${h(item.payload.name)}</h2>
 ${svg ? `<img alt="QR code for ${h(item.serial)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">` : ''}
 <strong>Serial ${h(item.serial)}</strong><p class="mono">GTIN ${h(item.gtin)}</p>${printable ? '<p>Scan to check the history</p>' : ''}</div>
 ${svg ? btn('expand', 'Enlarge QR', 'plain expand', 'expand') : ''}
 <p role="status">${msg}</p>
 ${!data.live && svg && ok ? phoneForm(confirmed(checked.tip), item.events.length > 1) : ''}
 <details class="findings" ${checked.checks.some(([, s]) => s === 'fail') ? 'open' : ''}><summary>Check results</summary><ul>${findings}</ul></details>
 <p class="sub">${h(fmt(checked.checked))} · ${checked.issuerRevoked ? 'Issuer signing key revoked' : checked.authority === 'fail' ? 'Issuer authority failed' : checked.authority === 'pass' ? 'Issuer recognised by this installation' : 'Issuer authority unconfirmed'}</p>
 <div class="actions">${printable ? btn('print', 'Print label', '', 'print') : ''}
 ${svg ? btn('qr', printable ? 'Save QR' : 'Save draft QR', 'secondary', 'arrow') : ''}${btn('file', 'Evidence file', 'plain', 'arrow')}${btn('inspect', 'Check again', 'plain', 'check')}</div>
 ${data.live ? `<p class="mono">${h(item.id)}</p><details><summary>Request issuer review</summary><p>Share these public details with your Passcheck distributor. They must confirm your business and signing rights independently, then run <code>npm run issuer:review -- Review-SERIAL.json</code> in their fork with your file.</p>${btn('review-key', 'Save review request', 'secondary', 'arrow')}</details>` : ''}`
}
function edit(retire) {
  render(
    btn('detail', 'Back to passport', 'plain', 'back') +
      heading(retire ? 'Retire passport' : 'Record an update', selected.payload.name + ' · ' + selected.serial) +
      `<div class="grid"><form class="card" id="${retire ? 'retire' : 'update'}"><div class="fields">
 ${
   retire
     ? ''
     : `<fieldset class="wide kinds"><legend>What happened?</legend><div class="row">${Object.entries(kinds)
         .map(
           ([key, title]) =>
             `<label><input type="radio" name="kind" value="${key}" ${key ? '' : 'checked'}>${title}</label>`
         )
         .join(
           ''
         )}</div><small>A sale records an event only. Control stays with the issuer. Recycling keeps this passport open until you retire it.</small></fieldset>`
 }
 ${notes('note', retire ? 'Why is this passport ending?' : 'What changed?', '', 240)}
 ${retire ? '' : notes('careNote', 'Current care instructions', selected.payload.careNote)}
 </div><div class="actions"><button>${retire ? 'Review retirement' : 'Review update'}</button>${btn('detail', 'Cancel', 'secondary')}</div></form><aside class="stack">${retire ? '<div class="notice">Retirement is permanent. The existing public history stays readable. No further entries can be added.</div>' : ''}${safety()}</aside></div>`
  )
}
let pending
function dialog(title, body, controls) {
  modal.innerHTML = `<h2 id="modal-heading">${title}</h2>${body}<div class="inline-error" role="alert"></div><div class="actions">${controls}</div>`
  if (!modal.open) modal.showModal()
  modal.querySelector('button')?.focus()
}
function review(body) {
  const issue = body.op === 'ISSUE',
    retire = body.op === 'RETIRE'
  pending = body
  const rows = issue
    ? [['Product', selected.name], ['GTIN', selected.gtin], ['Serial', body.serial], ...info(selected)]
    : [
        ['Product', selected.payload.name],
        ['Serial', selected.serial],
        ['Event', retire ? 'Retirement' : kinds[body.kind || '']],
        ['Description', body.note],
        ['Care', body.careNote]
      ]
  dialog(
    issue ? 'Review passport' : retire ? 'End this passport?' : 'Review update',
    pairs(rows) +
      (retire ? '<p class="notice">Retirement is permanent. No further entries can be added.</p>' : '') +
      safety(),
    btn('cancel', 'Back', 'secondary') +
      btn(
        'write',
        data.live ? 'Prepare transaction' : issue ? 'Create signed draft' : retire ? 'Retire draft' : 'Save update',
        retire ? 'danger' : ''
      )
  )
}
function quote(q) {
  pending = q
  const scripts = q.outputs
    .map(
      (o, i) =>
        `<details><summary>Output ${i} · ${i === 0 ? 'Passport' : 'Additional output · verify change'} · ${o.amount} sat</summary><p class="mono">${h(o.script)}</p></details>`
    )
    .join('')
  dialog(
    'Approve publication?',
    `<p class="mono">${h(q.subject)}</p>${pairs([
      ['Network', q.network === 'main' ? 'Mainnet' : 'Testnet'],
      ['Action', q.op],
      ['Fee', q.fee + ' sat'],
      ['Outputs + fee', q.total + ' sat'],
      ['Size', q.bytes + ' bytes']
    ])}${scripts}<p class="mono">${h(q.txid)}</p><p class="notice">Approval publishes this exact transaction permanently and spends wallet funds. This request expires after 90 seconds.</p>`,
    btn('reject', 'Cancel', 'secondary') + btn('approve', 'Approve and publish')
  )
}
function download(file, bytes, mime) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([bytes], { type: mime }))
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
async function saveCode(svg, serial) {
  const size = Number(svg.match(/viewBox="0 0 (\d+) /)?.[1])
  if (!size || size > 1200) throw Error('Couldn’t render the label.')
  const img = new Image()
  img.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(svg.replace('<svg ', `<svg width="${size}" height="${size}" `))
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * Math.ceil(640 / size)
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
  const png = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'))
  if (!png) throw Error('Couldn’t save the code. Try exporting the evidence file.')
  download((data.live ? 'Passcheck-' : 'DRAFT-') + serial + '.png', png, 'image/png')
}
async function write(decision) {
  const body = pending
  const result =
    decision === undefined
      ? await api('write', { ...body, confirmNetwork: data.network })
      : await api('decision', { txid: body.txid, id: body.id, approve: decision })
  if (result.quote) {
    quote(result.quote)
    return
  }
  pending = null
  modal.close()
  await load()
  if ($('#batch-list')) return showInbox(batch.id)
  detail(data.items.find(i => i.id === result.id) || result)
  // The new item is already saved. Keep editing and navigation responsive
  // while its preview loads. inspect drops responses for an old detail view.
  if (!data.live) void inspect().catch(error)
}
let board
async function openBoard(scope) {
  selected = inspection = undefined
  await load()
  const rows = await api('checks')
  board = dashboard({ data, scope, rows, render, api, heading, back })
  board.show()
}
let batch
async function showInbox(id) {
  selected = inspection = undefined
  await load()
  const response = await api('batches')
  batch = response.batches.find(b => b.id === id)
  if (batch) {
    render(
      btn('imports', 'All batches', 'plain', 'back') +
        heading(batch.id, 'Review each row before creating passports or recording events.') +
        batchView(batch, data) +
        safety()
    )
  } else
    render(
      back() +
        heading('Import & review batches', 'Start with a CSV or review a request from a connected system.') +
        inbox(response, data) +
        safety()
    )
}
async function createDrafts() {
  modal.close()
  const id = batch.id
  const rows = batch.rows.flatMap((r, i) => (r.state === 'ready' && !r.kind ? [i] : []))
  try {
    for (const [n, row] of rows.entries()) {
      $('#batch-progress').textContent = 'Creating draft ' + (n + 1) + ' of ' + rows.length + '…'
      await api('write', { batchId: id, row })
    }
  } finally {
    await showInbox(id)
  }
}
async function catalogueRows() {
  const csv = $('#csv').value
  if (!csv || csv.length > 240000) throw Error('Choose or paste a CSV smaller than 240 KB first.')
  const { parse } = await import('/csv-parser.js')
  try {
    return parse(csv, { bom: true, skip_empty_lines: true, max_record_size: 4096, to: 102 })
  } catch {
    throw Error('Check CSV quotes and the number of columns in each row.')
  }
}
async function action(key) {
  const [go, arg] = key.split(':')
  switch (go) {
    case 'dashboard':
      return openBoard()
    case 'batch-checks':
      return openBoard(batch)
    case 'filter':
      return board.filter(arg)
    case 'check-items':
      return board.runChecks(false)
    case 'print-items':
      return board.runChecks(true)

    case 'imports':
      return showInbox()
    case 'batch':
      return showInbox(arg)
    case 'map-columns': {
      const rows = await catalogueRows()
      if (!rows[0]?.length || rows[0].length > 50) throw Error('Paste a CSV with up to 50 columns first.')
      dialog(
        'Map catalogue columns',
        mappingForm(rows[0]),
        btn('cancel', 'Cancel', 'secondary') + btn('use-columns', 'Apply mapping')
      )
      return
    }
    case 'use-columns': {
      const rows = await catalogueRows()
      const targets = Array.from(modal.querySelectorAll('.mapping input:checked'), el => el.value)
      $('#csv').value = mapCatalogue(rows, targets)
      $('#mapping-status').textContent =
        'Mapped ' + (rows.length - 1) + ' rows. Check the remaining fields before sending.'
      modal.close()
      $('#csv').focus()
      return
    }
    case 'template':
      return download('passcheck.csv', sampleSheet(data), 'text/csv')
    case 'fill':
      $('#csv').value = sampleSheet(data)
      $('#csv').focus()
      return
    case 'review-row': {
      const row = batch.rows[Number(arg)]
      selected = row.kind ? data.items.find(i => i.gtin === row.gtin && i.serial === row.serial) : row.model
      if (!selected) throw Error('Refresh the batch first.')
      return review({
        ...row,
        op: row.kind === 'retirement' ? 'RETIRE' : row.kind ? 'UPDATE' : 'ISSUE',
        careNote: selected.payload?.careNote,
        batchId: batch.id,
        row: Number(arg)
      })
    }
    case 'drafts': {
      const n = batch.rows.filter(r => r.state === 'ready' && !r.kind).length
      return dialog(
        'Create ' + n + ' signed drafts?',
        '<p>Only new items in ' +
          h(batch.id) +
          ' will be created. Review lifecycle changes separately. If interrupted, reopen this batch to continue.</p>' +
          safety(),
        btn('cancel', 'Back', 'secondary') + btn('create-drafts', 'Create drafts')
      )
    }
    case 'create-drafts':
      return createDrafts()
    case 'sync':
      return dialog(
        'Send passport events?',
        '<p>Send up to 20 undelivered events, including earlier history, to the configured webhook. Includes item IDs, serials, transaction IDs and dates. Excludes product details and notes.</p>',
        btn('cancel', 'Back', 'secondary') + btn('deliver', 'Send events')
      )
    case 'deliver': {
      const result = await api('sync', {})
      modal.close()
      $('#sync-result').textContent =
        result.sent +
        ' sent · ' +
        result.remaining +
        ' remaining.' +
        (result.failed ? ' Delivery stopped. Check the receiver and try again.' : '')
      return
    }
    case 'home':
    case 'refresh':
      query = ''
      tab = 'items'
      await load()
      home()
      break
    case 'items':
    case 'models':
      tab = go
      query = ''
      home()
      break
    case 'reset':
      query = ''
      $('#search').value = ''
      list()
      break
    case 'practice-update': {
      const current = practiceStep(data, confirmed)
      if (current?.step !== 4) return
      selected = current.item
      edit(false)
      return
    }
    case 'practice': {
      const current = practiceStep(data, confirmed)
      if (!current) return
      if (current.item) {
        detail(current.item)
        await inspect()
        document.querySelector('#label')?.scrollIntoView({ block: 'start' })
      } else if (current.product) pick(current.product.gtin, true)
      return
    }
    case 'sample':
    case 'add':
      model(go === 'sample')
      break
    case 'pick':
      pick(arg)
      break
    case 'open':
      detail(data.items[Number(arg)])
      break
    case 'update':
    case 'retire':
      edit(go === 'retire')
      break
    case 'inspect':
      await inspect()
      break
    case 'reconcile':
      detail(await api('reconcile', { id: selected.id }))
      break
    case 'detail':
      detail(selected)
      break
    case 'cancel':
      pending = null
      modal.close()
      break
    case 'write':
      await write()
      break
    case 'approve':
      await write(true)
      break
    case 'reject':
      try {
        await api('decision', { txid: pending.txid, id: pending.id, approve: false })
      } finally {
        pending = null
        modal.close()
      }
      break
    case 'expand':
      if (data.live) await inspect()
      if (!inspection?.svg) throw Error('No current code is available.')
      dialog(
        inspection.printable ? 'Product passport' : 'Unpublished draft',
        `<div class="large-code"><img src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(inspection.svg)}" alt="QR code for ${h(selected.serial)}"><strong>${h(selected.payload.name)}</strong><p class="mono">Serial ${h(selected.serial)}</p></div>`,
        btn('cancel', 'Done', 'secondary')
      )
      break
    case 'qr':
      if (data.live) await inspect()
      if (!inspection?.svg) throw Error('No current code is available.')
      await saveCode(inspection.svg, selected.serial)
      break
    case 'print':
      await inspect()
      if (inspection.printable) {
        await $('#label img').decode()
        document.body.classList.add('printing')
        try {
          window.print()
        } finally {
          document.body.classList.remove('printing')
        }
      }
      break
    case 'review-key':
      if (!data.live) throw Error('Draft keys cannot be approved.')
      download(
        'Review-' + selected.serial + '.json',
        JSON.stringify(
          {
            purpose: 'Issuer review request · Business and signing rights require independent confirmation',
            network: data.network,
            subject: selected.id,
            name: selected.payload.manufacturer,
            key: data.issuer,
            firstTransaction: selected.events[0].id
          },
          null,
          2
        ),
        'application/json'
      )
      break
    case 'brc280':
    case 'enrol': {
      const setup = await api('brc280', { id: selected.id, tip: selected.tip })
      const config = key === 'enrol'
      download(
        (config ? 'Setup-' : 'Proof-') + selected.serial + '.json',
        JSON.stringify(config ? [setup] : setup.proof, null, 2),
        'application/json'
      )
      break
    }
    case 'file':
      download(
        'Evidence-' + selected.serial + '.json',
        JSON.stringify(await api('evidence', { id: selected.id })),
        'application/json'
      )
      break
    case 'help':
      dialog('Before you print', readiness(data), btn('cancel', 'Got it'))
      break
  }
}
async function run(task) {
  if (working) return
  working = true
  $('#error').hidden = true
  const clicked = document.activeElement
  const original = clicked?.innerHTML
  if (clicked?.tagName === 'BUTTON') {
    clicked.disabled = true
    clicked.textContent = 'Working…'
  }
  try {
    await task()
  } catch (e) {
    error(e)
  } finally {
    working = false
    if (clicked?.isConnected && clicked.tagName === 'BUTTON') {
      clicked.disabled = false
      clicked.innerHTML = original
    }
  }
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-go]')
  if (el) void run(() => action(el.dataset.go))
})
document.addEventListener('input', e => {
  if (e.target.id === 'monitor-search') return board.search(e.target.value)
  if (e.target.id === 'search') {
    query = e.target.value
    list()
  }
  if (e.target.name === 'serial')
    $('#preview').textContent = 'https://' + data.host + '/01/' + selected.gtin + '/21/' + e.target.value
})
modal.addEventListener('cancel', e => {
  e.preventDefault()
  if (!working) void run(() => action(pending?.txid ? 'reject' : 'cancel'))
})
modal.addEventListener('close', () => {
  if (modal.querySelector('.large-code')) {
    modal.replaceChildren()
    $('#label .expand')?.focus({ preventScroll: true })
  }
})
document.addEventListener('submit', e => {
  e.preventDefault()
  const form = e.target
  const values = Object.fromEntries(new FormData(form))
  void run(async () => {
    if (form.id === 'phone' && !data.live) {
      if (!matchesPhone(inspection, selected.tip, String(values.code))) {
        $('#code-error').textContent = 'Codes do not match. Scan this QR again and check the serial number.'
        form.elements.code.select()
        return
      }
      sessionStorage.setItem('practice:' + selected.tip, 'matched')
      form.outerHTML = phoneForm(true, selected.events.length > 1)
      $('#label .complete button')?.focus()
      return
    }
    if (form.id === 'import') {
      const { id } = await api('batches', { csv: values.csv, batchId: values.batchId })
      return showInbox(id)
    }
    if (form.id === 'auth') {
      token = values.token
      await load()
      home()
      return
    }
    if (form.id === 'model') {
      const m = await api('models', values)
      await load()
      pick(m.gtin, !data.live && values.reference === exampleReference)
      return
    }
    if (form.id === 'issue') {
      if (!/^[a-zA-Z0-9._-]{1,20}$/.test(values.serial) || ['.', '..'].includes(values.serial))
        throw Error('Use 1–20 letters, digits, dots, underscores or hyphens.')
      if (data.items.some(i => i.gtin === selected.gtin && i.serial === values.serial))
        throw Error('This item already has a passport. Find it by serial in the catalogue.')
      const key = 'passcheck:' + data.network + ':' + data.host + ':' + selected.gtin + ':' + values.serial
      const requestId = sessionStorage.getItem(key) || crypto.randomUUID()
      sessionStorage.setItem(key, requestId)
      review({ op: 'ISSUE', gtin: selected.gtin, serial: values.serial, requestId })
      return
    }
    review({ op: form.id.toUpperCase(), id: selected.id, tip: selected.tip, ...values })
  })
})
void run(async () => {
  await load()
  home()
})

document.addEventListener('change', e => {
  if (e.target.matches('.mapping input'))
    e.target.closest('details').querySelector('strong').textContent = e.target.value || 'Skip'
  if (e.target.matches('[data-select-item]')) return board.select(e.target)
  if (e.target.id !== 'csv-file') return
  const file = e.target.files[0],
    area = $('#csv')
  if (file)
    void run(async () => {
      area.value = ''
      if (file.size > 240000) throw Error('Choose a CSV smaller than 240 KB.')
      area.value = await file.text()
      area.focus()
    })
})
