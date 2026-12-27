import {
  createVerifier,
  configuredDirectories,
  parseInput,
  identify,
  SAMPLE,
  scopeOf,
  core,
  outcome,
  statusOf,
  labels,
  descriptions,
  titles,
  policies,
  purposes,
  defaultPurpose,
  guidance,
  productActions,
  exportReport,
  recency,
  type Result,
  type Comparison
} from '../verifier-core'
import { expo } from '../../app.json'
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') {
  const element = document.createElement(tag)
  element.textContent = text
  parent.append(element)
  return element
}
const client = createVerifier({
  trustProviders: configuredDirectories({
    async getItem(key) {
      return localStorage.getItem(key)
    },
    async setItem(key, value) {
      localStorage.setItem(key, value)
    }
  })
})
const link = byId<HTMLInputElement>('link'),
  test = byId<HTMLInputElement>('test'),
  report = byId('report'),
  progress = byId('progress'),
  handoff = byId<HTMLAnchorElement>('handoff')
let active: AbortController | undefined
function reset() {
  active?.abort()
  active = undefined
  report.hidden = true
  report.replaceChildren()
  progress.textContent = ''
  byId('go').hidden = false
  byId('cancel').hidden = true
  handoff.hidden = true
  try {
    const id = parseInput(link.value)
    handoff.href = expo.scheme + '://check?link=' + encodeURIComponent(id.requested)
    handoff.hidden = test.checked
  } catch {}
}
function show(r: Result) {
  const id = identify(r.subject)
  let comparison: Comparison = 'unchecked',
    purpose = defaultPurpose()
  report.replaceChildren()
  report.hidden = false
  add(
    report,
    'small',
    [r.sample ? 'FICTIONAL SAMPLE' : '', r.network === 'test' ? 'TESTNET' : 'MAINNET', scopeOf(r.subject).toUpperCase()]
      .filter(Boolean)
      .join(' · ')
  )
  add(report, 'h2', r.name)
  add(report, 'small', r.subject)
  const title = add(report, 'h3'),
    advice = add(report, 'p')
  const warning = add(report, 'p', 'A valid history can still be attached to a copied label.')
  warning.className = 'minor'
  const details = (name: string) => {
    const box = add(report, 'details')
    add(box, 'summary', name)
    return box
  }
  const code = id.serial ?? id.lot
  if (code) {
    const box = details(id.serial ? 'Compare serial numbers' : 'Compare batch numbers')
    const label = add(box, 'label', 'Type the code printed on the product')
    const input = add(label, 'input')
    input.autocomplete = 'off'
    input.autocapitalize = 'off'
    input.spellcheck = false
    const compare = add(box, 'button', 'Compare')
    const match = add(box, 'p')
    match.setAttribute('role', 'status')
    input.oninput = () => {
      comparison = 'unchecked'
      match.textContent = ''
      update()
    }
    compare.onclick = () => {
      comparison = !input.value.trim() ? 'unchecked' : input.value === code ? 'match' : 'mismatch'
      match.textContent =
        comparison === 'match' ? 'Codes match' : comparison === 'mismatch' ? 'Codes differ' : 'Enter the printed code.'
      update()
    }
  }
  const choices = details('Checking for')
  for (const key of purposes) {
    const label = add(choices, 'label')
    const radio = add(label, 'input')
    radio.type = 'radio'
    radio.name = 'purpose'
    radio.checked = key === purpose
    label.append(policies[key].label)
    radio.onchange = () => {
      purpose = key
      update()
    }
  }
  const support = add(report, 'div')
  function update() {
    const decision = guidance(r, purpose, comparison)
    title.textContent = decision.title
    title.className = decision.severity
    advice.textContent = decision.advice
    choices.querySelector('summary')!.textContent = 'Checking for · ' + policies[purpose].label
    support.replaceChildren()
    for (const action of productActions(r, comparison)) {
      const a = add(support, 'a', action.label + ' · ' + action.host + ' ↗')
      a.href = action.url
      a.rel = 'noreferrer noopener'
      a.target = '_blank'
    }
  }
  update()
  const summary = details(titles[outcome(r)] + ' · ' + core.filter(k => statusOf(r, k) === 'pass').length + '/5')
  for (const k of [...core, 'issuerAuthority', 'schema'] as const)
    add(summary, 'p', descriptions[k][0] + ' · ' + labels[statusOf(r, k)])
  if (r.issuerRevoked) add(summary, 'p', 'Issuer key revoked')
  if (r.issuer && statusOf(r, 'issuerAuthority') === 'pass') add(summary, 'p', 'Issuer · ' + r.issuer)
  for (const s of r.trustSources ?? []) add(summary, 'small', s.id + ' · ' + s.status)
  add(summary, 'small', recency(r) + ' · ' + r.report.checkedAt)
  const history = details('Product journey')
  for (const entry of r.entries)
    add(history, 'p', [entry.time.slice(0, 10), entry.op, entry.note].filter(Boolean).join(' · '))
  const evidence = details('Full evidence report')
  for (const check of r.report.checks) {
    add(evidence, 'strong', descriptions[check.name][0] + ' · ' + labels[check.status])
    add(evidence, 'p', descriptions[check.name][1])
  }
  add(evidence, 'button', 'Download report').onclick = () => {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(exportReport(r, false, purpose, comparison), null, 2)], { type: 'application/json' })
    )
    const a = document.createElement('a')
    a.href = url
    a.download = 'passcheck.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  report.focus()
}
async function run() {
  reset()
  const controller = (active = new AbortController())
  byId('go').hidden = true
  byId('cancel').hidden = false
  try {
    const result = await client.verify(link.value, {
      signal: controller.signal,
      network: test.checked ? 'test' : 'main',
      progress: (message, _, p) => {
        if (active === controller) progress.textContent = p ? p.name + ' · Checking history…' : message + '…'
      }
    })
    if (controller === active) {
      progress.textContent = ''
      show(result)
    }
  } catch (error) {
    if (controller === active)
      progress.textContent = error instanceof Error ? error.message : 'Could not check the passport.'
  } finally {
    if (controller === active) {
      active = undefined
      byId('go').hidden = false
      byId('cancel').hidden = true
    }
  }
}
byId('check').onsubmit = e => {
  e.preventDefault()
  void run()
}
byId('sample').onclick = () => {
  link.value = SAMPLE
  test.checked = false
  void run()
}
byId('cancel').onclick = () => {
  reset()
  progress.textContent = 'Check cancelled.'
}
link.oninput = test.onchange = reset
const fragment = new URLSearchParams(location.hash.slice(1))
try {
  const input = fragment.get('link') ?? location.origin + location.pathname
  link.value = parseInput(input).requested
  test.checked = fragment.get('network') === 'test'
} catch {}
reset()
