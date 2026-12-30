import {
  productInformation,
  evidenceSummary,
  fieldEvidence,
  versions,
  versionChanges,
  versionProof,
  replayVersion,
  versionResult,
  ownerFileMatch,
  ownerFileLimit,
  fileMatchMessage,
  journeyTitle,
  type Result,
  type Version
} from '../verifier-core'
import { experiments, runExperiment } from '../../src/brc280/demo'
import { add } from './ui'
import { timeline, claimPanel } from './claims'
import type { RelatedReport } from '../verifier-core'

function fold(parent: HTMLElement, label: string) {
  const box = add(parent, 'details')
  add(box, 'summary', label)
  return box
}
function action(parent: HTMLElement, label: string, click: () => void) {
  const button = add(parent, 'button', label)
  button.type = 'button'
  button.className = 'secondary'
  button.onclick = click
  return button
}
function feedback(box: HTMLElement) {
  const text = add(box, 'p')
  text.setAttribute('role', 'status')
  text.className = 'response'
  return text
}
export function experimentPanel(parent: HTMLElement) {
  const box = fold(parent, 'Try changing the evidence')
  add(box, 'p', 'Test a copy of the sample bicycle. The original stays untouched.')
  for (const [i, step] of experiments.entries()) {
    action(box, step.label, () => {
      try {
        result.textContent = runExperiment(i)
      } catch {
        result.textContent = 'Could not run the example.'
      }
    })
  }
  const result = feedback(box)
}
function fields(parent: HTMLElement, r: Result, rows: Version[], index: number) {
  const fields = fold(parent, 'Public fields · v' + (index + 1))
  fields.ontoggle = () => {
    if (!fields.open || fields.childElementCount > 1) return
    add(fields, 'p', 'Each value shows when it last changed. Find the author and date in Product journey.')
    const list = add(fields, 'dl')
    for (const field of fieldEvidence(rows, index)) {
      add(list, 'dt', field.label + ' · v' + field.since)
      add(list, 'dd', field.value)
    }
  }
  if (!rows[index]?.ownerHash) return
  const file = fold(parent, 'Restricted file · fingerprint only')
  add(file, 'p', 'If you have the encrypted file, compare it with this version. The file stays in your browser.')
  const input = add(file, 'input')
  input.type = 'file'
  input.hidden = true
  action(file, 'Check encrypted file', () => input.click())
  const result = feedback(file)
  let revision = 0
  input.onchange = async () => {
    const selected = input.files?.[0]
    input.value = ''
    if (!selected) return
    const run = ++revision
    result.textContent = ''
    try {
      if (!selected.size || selected.size > ownerFileLimit) throw Error()
      const bytes = new Uint8Array(await selected.arrayBuffer())
      if (run === revision) result.textContent = fileMatchMessage(ownerFileMatch(r, index, bytes))
    } catch {
      if (run === revision) result.textContent = 'Choose the original encrypted file, up to 6 MB.'
    }
  }
}

export function evidencePanels(
  parent: HTMLElement,
  r: Result,
  save: (data: unknown, name: string) => void,
  record?: string,
  notify?: (report?: RelatedReport) => void,
  signal?: AbortSignal
) {
  const rows = versions(r)
  const summary = evidenceSummary(r)
  const scope = fold(parent, 'What was verified?')
  add(scope, 'strong', summary.publicData)
  add(scope, 'p', summary.issuer + ' · ' + summary.publication)
  add(scope, 'small', summary.limits)
  if (rows.length) {
    const items = productInformation(rows.at(-1))
    const missing = items.filter(field => field.status === 'Not listed').length
    const info = fold(scope, 'Product information' + (missing ? ' · ' + missing + ' missing' : ''))
    add(info, 'small', 'A listed detail can still be wrong. Ask the maker about anything missing.')
    const list = add(info, 'ul')
    list.className = 'product-list'
    for (const field of items) {
      const row = add(list, 'li')
      add(row, 'span', field.label)
      add(row, 'small', field.status === 'Provided' ? 'Listed' : field.status === 'Not listed' ? 'Missing' : 'Private')
    }
  }
  if (rows.length) fields(scope, r, rows, rows.length - 1)
  const history = fold(parent, 'Product journey')
  timeline(history, r, rows, record)
  if (rows.length) claimPanel(parent, r, rows, notify, signal)
  const previous = r.pending?.lastPublishedVersion
  if (previous && rows[previous - 1]) {
    action(parent, 'View earlier version ' + previous, () => {
      history.open = true
      const box = history.querySelectorAll(':scope > details')[previous - 1] as HTMLDetailsElement
      box.open = true
      box.scrollIntoView({ block: 'start' })
    })
  }
  if (record) {
    const position = rows.findIndex(s => s.entry === record)
    const banner = add(parent, 'p')
    banner.className = 'decision'
    banner.textContent =
      position < 0
        ? 'The requested version is missing. Do not rely on this history.'
        : position + 1 < rows.length
          ? 'You requested version ' +
            (position + 1) +
            '. There are newer entries. The summary covers all ' +
            rows.length +
            ' entries.'
          : 'The requested version matches the last entry in this history.'
    parent.prepend(banner)
    history.open = true
  }
  r.entries.forEach((entry, index) => {
    const current = rows[index]
    const box = fold(history, 'v' + (index + 1) + ' · ' + journeyTitle(entry) + ' · ' + entry.time.slice(0, 10))
    if (!current) return
    if (current.entry === record) box.open = true
    function render() {
      if (!box.open || box.childElementCount > 1) return
      if (index) {
        let from = index - 1
        const controls = add(box, 'div')
        controls.className = 'compare-versions'
        const left = action(controls, '‹', () => compare(from - 1))
        const title = add(controls, 'strong')
        const right = action(controls, '›', () => compare(from + 1))
        left.setAttribute('aria-label', 'Earlier comparison version')
        right.setAttribute('aria-label', 'Later comparison version')
        const diff = add(box, 'div')
        diff.setAttribute('aria-live', 'polite')
        function compare(i: number) {
          from = i
          title.textContent = 'Version ' + (from + 1) + ' → ' + (index + 1)
          left.disabled = !i
          right.disabled = i === index - 1
          left.hidden = right.hidden = index === 1
          const changes = versionChanges(rows[i]!, rows[index]!)
          diff.replaceChildren()
          if (!changes.length) add(diff, 'p', 'No product fields changed.')
          for (const d of changes) {
            add(diff, 'small', d.label)
            add(diff, 'p', d.from + ' → ' + d.to)
          }
        }
        compare(from)
      }
      const verify = action(box, 'Verify version ' + (index + 1), async () => {
        verify.disabled = true
        try {
          const checked = await replayVersion(r, index, new AbortController().signal)
          status.textContent = versionResult(r, index, checked)
        } catch {
          status.textContent = 'Could not verify this version. Check the original passport.'
        } finally {
          verify.disabled = false
        }
      })
      const status = feedback(box)
      fields(box, r, rows, index)
      const source = fold(box, 'Record and author')
      for (const [label, time] of [
        ['Time given by the author', entry.time],
        ['Added to a block', entry.blockTime],
        ['Checked on this device', r.report.checkedAt]
      ] as const) {
        add(source, 'small', label)
        add(source, 'p', time ? new Date(time).toLocaleString() : 'Time not confirmed')
      }
      add(source, 'small', 'The block time is approximate. It doesn’t tell us when the event happened.')
      const ids = fold(source, 'Technical details')
      add(ids, 'small', 'Record ID')
      add(ids, 'p', current!.entry)
      add(ids, 'small', 'Author’s public key')
      add(ids, 'p', entry.actor)
      action(box, 'Download proof through this version', () =>
        save(versionProof(r, index), 'passcheck-v' + (index + 1) + '.json')
      )
      if (!r.offline) {
        const url = new URL(location.pathname, location.origin)
        url.hash = new URLSearchParams({ link: r.subject, network: r.network, record: current!.entry }).toString()
        const a = add(box, 'a', 'Link to this version')
        a.href = url.href
        a.target = '_blank'
        a.rel = 'noopener noreferrer'
      }
    }
    box.ontoggle = render
    if (box.open) render()
  })
  if (r.sample) experimentPanel(parent)
}
