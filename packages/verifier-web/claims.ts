import { add } from './ui'
import {
  checkFields,
  claims,
  signerLevel,
  snapshot,
  journeyTitle,
  checkRelated,
  relatedWords,
  currentEvidence,
  organisation,
  type RelatedReport,
  type Result,
  type Version
} from '../verifier-core'

function fold(parent: HTMLElement, label: string) {
  const box = add(parent, 'details')
  add(box, 'summary', label)
  return box
}

export function timeline(history: HTMLElement, r: Result, rows: Version[], record?: string) {
  if (rows.length < 2) return
  const panel = add(history, 'div')
  panel.className = 'timeline'
  const label = add(panel, 'strong')
  const slider = add(panel, 'input')
  slider.type = 'range'
  slider.min = '1'
  slider.max = String(rows.length)
  const position = rows.findIndex(s => s.entry === record)
  slider.value = String(position < 0 ? rows.length : position + 1)
  slider.setAttribute('aria-label', 'View passport version')
  const output = add(panel, 'div')
  output.setAttribute('aria-live', 'polite')
  function display() {
    const index = Number(slider.value) - 1
    const item = r.entries[index]!
    const data = snapshot(rows, index)!
    const version = 'Version ' + (index + 1) + ' of ' + rows.length
    label.textContent = version
    slider.setAttribute('aria-valuetext', version)
    output.replaceChildren()
    add(output, 'small', index === rows.length - 1 ? 'Last in this report' : 'Earlier version')
    add(output, 'strong', journeyTitle(item))
    add(output, 'p', new Date(item.time).toLocaleString())
    if (index > 0 && !data.changes.length) add(output, 'p', 'No public details changed.')
    const list = add(output, 'div')
    if (!index) {
      for (const f of data.fields
        .filter(v =>
          ['name', 'productName', 'modelName', 'manufacturerName', 'manufacturer', 'brandName'].includes(v.field)
        )
        .slice(0, 2))
        add(list, 'p', f.label + ' · ' + f.value)
    }
    let rest: HTMLElement = list
    data.changes.forEach((f, i) => {
      if (i === 2) rest = fold(list, 'More changes · ' + (data.changes.length - 2))
      add(rest, 'strong', f.label)
      add(rest, 'small', 'Before · ' + f.from)
      add(rest, 'p', 'Now · ' + f.to)
    })
    const all = fold(output, 'All details · Version ' + (index + 1))
    all.ontoggle = () => {
      if (all.open && all.childElementCount === 1) for (const f of data.fields) add(all, 'p', f.label + ' · ' + f.value)
    }
  }
  slider.oninput = display
  display()
}

export function claimPanel(
  parent: HTMLElement,
  r: Result,
  rows: Version[],
  notify?: (report?: RelatedReport) => void,
  signal?: AbortSignal
) {
  const box = fold(parent, 'Product claims')
  let report: RelatedReport | undefined
  const signer = signerLevel(r)
  const level = add(box, 'strong', signer)
  if (signer === 'Approved issuer') add(box, 'p', r.issuer)
  add(box, 'p', 'A signature links a record to a key. It can’t prove a claim is true.')
  const rules = checkFields(rows.at(-1), r.subject, organisation.profiles ?? {})
  if (rules.length) {
    const fields = fold(box, 'Product rules')
    for (const field of rules) add(fields, 'p', field.label + ' · ' + field.message)
  }
  const service = organisation.evidence
  const all = claims(r, rows)
  const search = add(add(box, 'label', 'Find a claim'), 'input')
  search.type = 'search'
  const list = add(box, 'div')
  function render() {
    level.textContent = signerLevel(r, report)
    list.replaceChildren()
    const filtered = all.filter(f => f.label.toLowerCase().includes(search.value.trim().toLowerCase()))
    if (!filtered.length) add(list, 'p', 'No matching claims.')
    for (const f of filtered) {
      const matches = report?.checks.filter(c => c.fields.includes(f.field)) ?? []
      const item = fold(list, f.label + ' · Version ' + f.since + (matches.length ? ' · Also in a credential' : ''))
      item.ontoggle = () => {
        if (!item.open || item.childElementCount > 1) return
        add(item, 'p', f.value)
        add(
          item,
          'small',
          (f.signed ? 'Signed entry' : 'Signature not confirmed') + ' · ' + new Date(f.time).toLocaleString()
        )
        for (const c of matches) add(item, 'p', 'Same value in credential · ' + c.id)
        const tech = fold(item, 'Technical details')
        add(tech, 'small', f.signed ? 'Signed with this key' : 'Recorded key')
        add(tech, 'code', f.actor)
        add(tech, 'small', 'Record ID')
        add(tech, 'code', f.source)
      }
    }
  }
  search.oninput = render
  box.ontoggle = () => {
    if (box.open && !list.childElementCount) render()
  }
  if (!service || r.offline) return
  const extra = fold(box, 'Related evidence')
  box.insertBefore(extra, search.parentElement)
  add(
    extra,
    'p',
    'We send the passport ID to ' +
      new URL(service.resolver).host +
      ' and public credentials to ' +
      new URL(service.verifier).host +
      '.'
  )
  const output = add(extra, 'div')
  output.setAttribute('role', 'status')
  const action = add(extra, 'button', 'Check related evidence')
  let controller: AbortController | undefined
  let expiry: ReturnType<typeof setTimeout> | undefined
  signal?.addEventListener(
    'abort',
    () => {
      controller?.abort()
      clearTimeout(expiry)
    },
    { once: true }
  )
  function clear() {
    clearTimeout(expiry)
    report = undefined
    notify?.()
    render()
  }
  action.onclick = async () => {
    if (controller) {
      controller.abort()
      return
    }
    clear()
    const request = (controller = new AbortController())
    action.textContent = 'Cancel check'
    output.textContent = 'Checking related credentials…'
    try {
      const result = await checkRelated(r, service, request.signal)
      if (request.signal.aborted || !box.isConnected) return
      report = currentEvidence(r, result)
      if (!report) throw Error()
      output.replaceChildren()
      add(output, 'small', 'Checked ' + new Date(report.checkedAt).toLocaleString())
      if (!report.checks.length) add(output, 'p', 'No supported links found.')
      for (const check of report.checks) {
        add(output, 'strong', relatedWords[check.state])
        if (check.issuer) add(output, 'p', 'Issuer ID · ' + check.issuer)
        if (check.domain) add(output, 'p', 'Signing domain · ' + check.domain)
        if (check.gs1) add(output, 'p', 'GS1 licence checked for this product code.')
        if (check.status === 'active') add(output, 'p', 'Status check passed.')
        if (check.id) add(output, 'small', check.id)
      }
      notify?.(report)
      render()
      const end = Math.min(
        report.checkedAt + Math.min(5, organisation.policy?.maxMinutes ?? 5) * 60000,
        ...report.checks.map(v => v.expires ?? Infinity)
      )
      expiry = setTimeout(
        () => {
          clear()
          output.textContent = 'Check again for a current result.'
        },
        Math.max(1, end - Date.now())
      )
    } catch {
      output.textContent = request.signal.aborted ? 'Check cancelled.' : 'Couldn’t load the records. Try again later.'
    } finally {
      controller = undefined
      action.textContent = 'Check related evidence'
    }
  }
}
