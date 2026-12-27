import { btn, h, icon, fmt, kinds, pairs, info } from './ui.js'
export function sampleSheet(data) {
  const header = 'reference,serial,name,category,material,careNote'
  if (data.live) return header + '\n'
  return (
    header +
    ',manufacturer,manufacturerContact\n' +
    ['001', '002', '003']
      .map(s => '321765432,WK-' + s + ',Weekend tote,Bags,Canvas,Spot clean,Sample workshop,hello@workshop.example')
      .join('\n')
  )
}
export function inbox(response, data) {
  const { batches, integration, webhook } = response
  const rows = batches
    .map(b => {
      const n = b.rows.filter(r => r.state === 'ready').length
      const changed = b.rows.some(r => r.state === 'changed')
      return `<button class="item" data-go="batch:${h(b.id)}"><span class="name">${h(b.id)}<small>${b.source === 'operator' ? 'Studio' : 'Integration'} · ${h(fmt(b.created))} · ${b.rows.length} items</small></span><span class="pill ${changed ? 'pending' : n ? '' : 'good'}">${changed ? 'Changed' : n ? n + ' ready' : 'In catalogue'}</span>${icon('right')}</button>`
    })
    .join('')
  return `<div class="grid work"><form id="import" class="card stack"><h2>Import a CSV</h2><p>Use one row per item, up to 100. Keep leading zeros by formatting identifiers as text.</p>
 <div class="row">${btn('template', 'CSV template', 'secondary', 'arrow')}${data.live ? '' : btn('fill', 'Use sample data', 'plain')}</div>
 <label>Batch ID<input required name="batchId" pattern="[A-Za-z0-9_\\-]{1,64}" maxlength="64" value="import-${crypto.randomUUID().slice(0, 8)}"><small>Reuse this ID to retry the same import.</small></label>
 <label>Choose a CSV file<input type="file" id="csv-file" accept=".csv,text/csv"></label>
 <label>Or paste rows with headers<textarea required id="csv" name="csv" placeholder="gtin,serial" spellcheck="false"></textarea></label>
 <div class="row">${btn('map-columns', 'Map my columns', 'secondary', 'arrow')}<small id="mapping-status" role="status">Match catalogue headers and skip private fields before sending.</small></div>
 <details><summary>Which columns do I need?</summary><p>For saved products, use gtin and serial. For new products, fill out the template. Repeat product details for each serial. ${data.live ? 'Use your licensed item reference or full GTIN on Mainnet. Testnet requires nine reference digits. Studio supplies the business name and contact.' : 'Use nine reference digits. Only use fictional details.'}</p></details>
 <button>Validate & review</button><small>No passports are signed during import.</small></form>
 <div class="stack"><section class="card"><h2>Saved batches</h2>${rows || '<p>Your first validated batch will appear here. Return anytime to finish it.</p>'}${btn('imports', 'Refresh batches', 'plain')}</section>
 <aside class="card"><h2>Connections</h2><p>POS / ERP access · ${integration ? 'Enabled' : 'Off'}</p><p>Webhook delivery · ${webhook ? 'Manual' : 'Off'}</p>${webhook ? btn('sync', 'Sync events', 'secondary') + '<p role="status" id="sync-result"></p>' : '<small>See the Studio integration guide to connect your system.</small>'}</aside></div></div>`
}
export function batchView(batch, data) {
  const count = batch.rows.filter(r => r.state === 'ready' && !r.kind).length
  const existing = batch.rows.filter(r => r.state === 'exists').length
  const rows = batch.rows
    .map((r, i) => {
      const event = r.kind === 'retirement' ? 'Retire permanently' : r.kind ? kinds[r.kind] : 'Issue passport'
      const item = data.items.find(x => x.gtin === r.gtin && x.serial === r.serial)
      return `<article class="record"><div class="row"><div><strong>${h(r.model.name)} · ${h(r.serial)}</strong><small>${event} · GTIN ${h(r.gtin)}</small></div>
    ${r.state === 'ready' ? btn('review-row:' + i, 'Review', 'secondary', 'right') : r.state === 'changed' ? '<span class="pill pending">Record changed · import again</span>' : item ? btn('open:' + data.items.indexOf(item), 'In catalogue', 'plain', 'right') : ''}</div>
    ${r.note ? '<p>' + h(r.note) + '</p>' : ''}<details><summary>Public details</summary>${pairs(info(item?.payload || r.model))}</details></article>`
    })
    .join('')
  return `<section class="card work" id="batch-list"><div class="row"><div><h2>${existing} of ${batch.rows.length} already recorded</h2><p>${batch.source === 'operator' ? 'Studio' : 'Integration'} · ${h(fmt(batch.created))}</p></div><div class="row">${existing ? btn('batch-checks', 'Check this batch', 'secondary', 'check') : ''}${!data.live && count ? btn('drafts', 'Create ' + count + ' new drafts', '', 'plus') : ''}</div></div><p role="status" id="batch-progress"></p>${rows}</section>`
}
