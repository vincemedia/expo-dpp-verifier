const h = x =>
  String(x ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
const paths = {
  box: 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M7.5 4.5l9 5',
  plus: 'M5 12h14M12 5v14',
  doc: 'M6 3h8l5 5v13H5V3h1M14 3v6h5M8 13h8M8 17h5',
  back: 'M20 12H4M11 5l-7 7 7 7',
  right: 'm9 6 6 6-6 6',
  check: 'M4 5l8-3 8 3v6c0 6-8 11-8 11S4 17 4 11zM8 11l3 3 5-5',
  print: 'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6z',
  expand: 'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
  arrow: 'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
  time: 'M12 7v5l4 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0'
}
const icon = k =>
  k
    ? `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[k]}"/></svg>`
    : ''
const btn = (action, text, kind = '', sym = '') =>
  `<button type="button" class="${kind}" data-go="${h(action)}">${icon(sym)}${h(text)}</button>`
const statuses = {
  draft: 'Local draft',
  pending: 'Review pending',
  publishing: 'Awaiting proof',
  indexed: 'Proof delivered',
  retired: 'Retired'
}
const tag = state => `<span class="pill ${state}">${statuses[state]}</span>`
const fmt = s => new Date(s).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
const pairs = rows =>
  `<dl>${rows
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `<dt>${h(k)}</dt><dd>${h(v)}</dd>`)
    .join('')}</dl>`
const info = m => [
  ['Manufacturer', m.manufacturer],
  ['Public contact', m.manufacturerContact],
  ['Category', m.category],
  ['Model', m.modelIdentifier],
  ['Material', m.materials[0].material],
  ['Care', m.careNote],
  ['Guarantee', m.guarantee != null ? m.guarantee + ' months' : undefined]
]
const kinds = {
  '': 'General update',
  sale: 'Sale',
  repair: 'Repair',
  refurbishment: 'Refurbishment',
  recycling: 'Recycling'
}

export { h, btn, icon, pairs, info, fmt, kinds, statuses, tag }
