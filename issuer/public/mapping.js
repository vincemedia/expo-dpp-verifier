import { h } from './ui.js'

const fields = [
  'gtin',
  'reference',
  'serial',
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
const aliases = {
  serialnumber: 'serial',
  lotserial: 'serial',
  itemreference: 'reference',
  productname: 'name',
  modelname: 'name',
  careinstructions: 'careNote',
  gtin14: 'gtin'
}
const normalize = value => value.trim().toLowerCase().replace(/[-_ ]/g, '')
export function suggestions(headers) {
  return headers.map(header => {
    const key = normalize(header)
    return fields.find(field => normalize(field) === key) ?? (Object.hasOwn(aliases, key) ? aliases[key] : '')
  })
}
export function mappingForm(headers) {
  const suggested = suggestions(headers)
  return (
    '<p>Choose which columns to include. Only mapped fields will remain in the sheet. Leave private data out.</p>' +
    headers
      .map(
        (header, i) =>
          '<details class="mapping"><summary>' +
          h(header) +
          ' → <strong>' +
          h(suggested[i] || 'Skip') +
          '</strong></summary><fieldset class="kinds"><legend>Map ' +
          h(header) +
          ' to</legend><div class="row">' +
          ['', ...fields]
            .map(
              field =>
                '<label><input type="radio" name="map' +
                i +
                '" value="' +
                field +
                '" ' +
                (suggested[i] === field ? 'checked' : '') +
                '>' +
                (field || 'Skip') +
                '</label>'
            )
            .join('') +
          '</div></fieldset></details>'
      )
      .join('')
  )
}
export function mapCatalogue(rows, targets) {
  const used = targets.filter(Boolean)
  if (rows.length < 2 || rows.length > 101 || rows.some(row => row.length !== targets.length))
    throw Error('Use 1–100 complete rows with headers.')
  if (!used.includes('serial') || !used.some(f => ['gtin', 'reference'].includes(f)))
    throw Error('Choose a serial and either a GTIN or an item reference.')
  if (new Set(used).size !== used.length || used.some(field => !fields.includes(field)))
    throw Error('Choose each destination once.')
  const quote = value => '"' + value.replaceAll('"', '""') + '"'
  return [
    used.join(','),
    ...rows.slice(1).map(row =>
      row
        .filter((_, i) => targets[i])
        .map(quote)
        .join(',')
    )
  ].join('\n')
}
