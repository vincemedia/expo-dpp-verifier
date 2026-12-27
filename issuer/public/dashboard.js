import { btn, fmt, h, tag } from './ui.js'

const filters = {
  all: 'All',
  attention: 'Needs attention',
  missing: 'Missing evidence',
  unchecked: 'Unchecked',
  retired: 'Retired'
}
const labels = {
  actorSignatures: 'Author signatures',
  publisherSignatures: 'Publisher permission',
  linkage: 'History links',
  inclusion: 'Public record',
  copies: 'Matching copies',
  schema: 'Product format',
  issuerAuthority: 'Issuer authority'
}
const verdicts = {
  passed: 'History passed',
  partial: 'Incomplete history',
  review: 'Review history',
  failed: 'Checks failed',
  unavailable: 'Check unavailable',
  offline: 'Draft checked'
}

export function findings(item, snapshot, live) {
  const check = snapshot?.tip === item.tip ? snapshot : null
  const issues = []
  if (item.status === 'pending') issues.push('Resolve the interrupted publication')
  if (item.status === 'publishing') issues.push('Waiting for proof delivery')
  const failed = (!live && check?.ok === false) || check?.publicCheck === 'failed'
  const blocked = live && item.status !== 'retired' && (check?.labelBlocked ?? check?.printable === false)
  if (blocked) issues.push('Label locked · open this passport and check the latest public entry')
  const attention =
    blocked || failed || ['unavailable', 'review'].includes(check?.publicCheck) || item.status === 'pending'
  const incomplete = check?.checks?.filter(([, v]) => v !== 'pass') || []
  if (check?.issuerRevoked) issues.push('Issuer signing key revoked')
  else if (live && check?.authority && check.authority !== 'pass') incomplete.push(['issuerAuthority', check.authority])
  for (const [key, status] of incomplete) {
    if (!live && status !== 'fail') continue
    issues.push((labels[key] || key) + (status === 'fail' ? ' failed' : ' unchecked'))
  }
  const missing =
    item.status === 'publishing' ||
    (live && (check?.publicCheck === 'partial' || incomplete.some(([, v]) => v !== 'fail')))
  const title = !check
    ? snapshot
      ? 'Changed · recheck'
      : 'Unchecked'
    : failed
      ? 'Checks failed'
      : verdicts[check.publicCheck]
  return { title, issues, check, attention, missing, unchecked: !check, retired: item.status === 'retired' }
}

export function canPrint(items, results, workspace) {
  return (
    workspace.live &&
    workspace.network === 'main' &&
    items.length > 0 &&
    items.length === results.length &&
    items.every((item, i) => {
      const result = results[i],
        current = workspace.items.find(x => x.id === item.id)
      return (
        current &&
        current.tip === item.tip &&
        ['publishing', 'indexed'].includes(current.status) &&
        result?.subject === item.id &&
        result.tip === item.tip &&
        result.printable === true &&
        result.ok === true &&
        result.publicCheck === 'passed' &&
        result.svg
      )
    })
  )
}
async function printSheet(items, results) {
  const sheet = document.createElement('section')
  sheet.className = 'sheet'
  sheet.innerHTML = items
    .map(
      (
        item,
        i
      ) => `<article class="label ticket"><div class="tag">Product passport</div><h2>${h(item.payload.name)}</h2>
  <img alt="QR code for ${h(item.serial)}" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(results[i].svg)}">
  <strong>Serial ${h(item.serial)}</strong><p class="mono">GTIN ${h(item.gtin)}</p><p>Scan to check the history</p></article>`
    )
    .join('')
  document.body.append(sheet)
  try {
    await Promise.all([...sheet.querySelectorAll('img')].map(img => img.decode()))
    document.body.classList.add('printing')
    window.print()
  } finally {
    document.body.classList.remove('printing')
    sheet.remove()
  }
}
export function dashboard({ data, scope, rows, render, api, heading, back }) {
  const checks = new Map(rows.map(row => [row.subject, row]))
  const items = data.items.filter(i => !scope || scope.rows.some(r => r.serial === i.serial && r.gtin === i.gtin))
  const selected = new Set()
  let query = '',
    filter = 'all',
    visible = [],
    running = false
  const $ = s => document.querySelector(s)
  const status = item => findings(item, checks.get(item.id), data.live)
  const targets = () => visible.filter(i => !selected.size || selected.has(i.id))
  function controls() {
    const count = targets().length
    $('#monitor-actions').innerHTML = count
      ? btn('check-items', 'Check ' + count + (count === 1 ? ' item' : ' items'), '', 'check') +
        (data.live && data.network === 'main' ? btn('print-items', 'Check & print', 'secondary', 'print') : '')
      : ''
    if (running)
      $('#monitor-actions')
        .querySelectorAll('button')
        .forEach(b => (b.disabled = true))
  }
  function list() {
    const matches = items.filter(i =>
      [i.payload.name, i.serial, i.gtin].join(' ').toLowerCase().includes(query.trim().toLowerCase())
    )
    const categories = Object.entries(filters)
    $('#monitor-filters').innerHTML = categories
      .map(
        ([key, label]) =>
          `<button class="secondary" data-go="filter:${key}" aria-pressed="${key === filter}">${label} · ${key === 'all' ? matches.length : matches.filter(i => status(i)[key]).length}</button>`
      )
      .join('')
    visible = matches.filter(i => filter === 'all' || status(i)[filter])
    for (const id of selected) if (!visible.some(i => i.id === id)) selected.delete(id)
    $('#monitor-list').innerHTML =
      visible
        .map(i => {
          const { title, issues, check, attention, missing } = status(i)
          const index = data.items.indexOf(i)
          return `<article class="record"><div class="row"><label class="choice"><input type="checkbox" data-select-item="${index}" ${selected.has(i.id) ? 'checked' : ''}><span>${h(i.payload.name)} · ${h(i.serial)}<small>GTIN ${h(i.gtin)}</small></span></label>
        <div class="row">${tag(i.status)}${btn('open:' + index, 'Open', 'plain', 'right')}</div></div>
        <div class="row report-line"><span class="pill ${attention ? 'retired' : missing ? 'pending' : check ? 'good' : ''}">${h(title)}</span>
        ${check ? '<small>Last checked ' + h(fmt(check.checked)) + '</small>' : ''}</div>
        ${issues.length ? '<p>' + h(issues.join(' · ')) + '</p>' : ''}</article>`
        })
        .join('') || '<p>No matching passports. Try another filter or search.</p>'
    controls()
  }
  function show() {
    render(
      (scope ? btn('batch:' + scope.id, 'Back to batch', 'plain', 'back') : back()) +
        heading(
          'Checks & labels',
          scope ? 'Batch ' + scope.id : 'Review saved checks and publication status across the catalogue.'
        ) +
        (items.length
          ? `<section class="card work"><input id="monitor-search" type="search" aria-label="Search passports" placeholder="Search by name, GTIN or serial">
   <div id="monitor-filters" class="actions"></div>
   <p>Tick specific items or leave all unticked to check every visible item. Changing filters clears your selection.</p>
   <small>${data.live ? (data.network === 'main' ? 'Printing runs fresh public checks. If any selected item is blocked, no labels print.' : 'Testnet is for rehearsals. Customer labels require Mainnet.') : 'Draft checks run on local records. Open a passport for a preview QR. Customer labels require Mainnet.'}</small>
   <div class="actions" id="monitor-actions"></div><p role="status" id="monitor-progress"></p><div id="monitor-list"></div></section>`
          : '<section class="card"><h2>No passports yet</h2><p>Import products and create passports to start checking their history.</p>' +
            btn('imports', 'Import a batch', '', 'box') +
            '</section>')
    )
    if (items.length) list()
  }
  async function runChecks(print) {
    const current = targets()
    if (!current.length || current.length > 100) throw Error('Choose between 1 and 100 items at a time.')
    const progress = $('#monitor-progress')
    const results = []
    let errors = 0
    running = true
    $('#monitor-search').disabled = true
    $('#monitor-list').inert = true
    $('#monitor-filters').inert = true
    controls()
    try {
      for (const [i, item] of current.entries()) {
        progress.textContent = 'Checking ' + (i + 1) + ' of ' + current.length + ' · ' + item.serial
        try {
          const result = await api('check', { id: item.id, summary: !print })
          checks.set(item.id, result)
          results.push(result)
          if (result.tip !== item.tip || !result.ok) errors++
        } catch (e) {
          if (!progress.isConnected) throw e
          checks.set(item.id, { tip: item.tip, checked: new Date().toISOString(), publicCheck: 'unavailable' })
          results.push(null)
          errors++
        }
      }
      progress.textContent = current.length + ' checked · ' + errors + ' failed or unavailable.'
      if (print) {
        if (!canPrint(current, results, await api('workspace'))) {
          progress.textContent =
            'No labels printed. Open the affected records, resolve missing evidence or changes, then check again.'
          return
        }
        await printSheet(current, results)
      }
    } finally {
      running = false
      if (progress.isConnected) {
        $('#monitor-search').disabled = false
        $('#monitor-list').inert = false
        $('#monitor-filters').inert = false
        list()
      }
    }
  }
  return {
    show,
    runChecks,
    search(value) {
      query = value
      selected.clear()
      list()
    },
    filter(key) {
      filter = key
      selected.clear()
      list()
      $('[data-go="filter:' + key + '"]').focus()
    },
    select(el) {
      const item = data.items[Number(el.dataset.selectItem)]
      if (el.checked) selected.add(item.id)
      else selected.delete(item.id)
      controls()
    }
  }
}
