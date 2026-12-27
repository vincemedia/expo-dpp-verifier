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
const start = byId('start'),
  pending = byId('pending'),
  again = byId('again'),
  error = byId('error')
let active: AbortController | undefined
function display(view: 'start' | 'checking' | 'result') {
  start.hidden = view !== 'start'
  pending.hidden = view !== 'checking'
  report.hidden = again.hidden = view !== 'result'
  error.hidden = true
  if (view !== 'start') window.scrollTo(0, 0)
}
function reset() {
  active?.abort()
  active = undefined
  display('start')
  report.oninput = null
  report.replaceChildren()
  progress.textContent = ''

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
  display('result')
  add(
    report,
    'small',
    [r.sample ? 'FICTIONAL SAMPLE' : '', r.network === 'test' ? 'TESTNET' : 'MAINNET', scopeOf(r.subject).toUpperCase()]
      .filter(Boolean)
      .join(' · ')
  )
  add(report, 'h2', r.name)
  const passed = core.filter(k => statusOf(r, k) === 'pass').length
  const score = add(report, 'div', titles[outcome(r)] + ' · ' + passed + '/' + core.length)
  score.className = 'score ' + outcome(r)
  const decisionBox = add(report, 'div')
  decisionBox.className = 'decision'
  decisionBox.setAttribute('aria-live', 'polite')
  const context = add(decisionBox, 'small')
  const title = add(decisionBox, 'h3'),
    advice = add(decisionBox, 'p')
  const demo = r.sample && outcome(r) === 'passed' && id.serial
  const tour = add(report, 'div')
  tour.className = 'tour'
  tour.hidden = !demo
  const tourStep = add(tour, 'strong'),
    hint = add(tour, 'p'),
    step = add(tour, 'button')
  step.type = 'button'
  let stage = 0
  const details = (name: string) => {
    const box = add(report, 'details')
    add(box, 'summary', name)
    return box
  }
  const code = id.serial ?? id.lot
  let applyCode: (value: string) => void = () => {}
  if (code) {
    const box = details(id.serial ? 'Compare serial numbers' : 'Compare batch numbers')
    add(box, 'small', 'From the passport')
    add(box, 'code', code)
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
    compare.onclick = () => applyCode(input.value)
    input.onkeydown = e => {
      if (e.key === 'Enter') applyCode(input.value)
    }
    applyCode = value => {
      input.value = value
      comparison = !input.value.trim() ? 'unchecked' : input.value === code ? 'match' : 'mismatch'
      match.textContent =
        comparison === 'match' ? 'Codes match' : comparison === 'mismatch' ? 'Codes differ' : 'Enter the printed code.'
      update()
    }
  }
  const choices = details('Checking for')
  const radios = new Map<string, HTMLInputElement>()
  for (const key of purposes) {
    const label = add(choices, 'label')
    const radio = add(label, 'input')
    radios.set(key, radio)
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
    context.textContent = policies[purpose].label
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
  const summary = details('What did we check?')
  add(summary, 'small', r.subject)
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
  function saveFile(data: unknown, filename: string) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  if (r.bundle) {
    add(
      evidence,
      'p',
      'The evidence file includes public identifiers and signed records for replay. It excludes your comparison and the live findings.'
    )
    add(evidence, 'button', 'Download evidence file').onclick = () => saveFile(r.bundle, 'passcheck-evidence.json')
  }
  if (outcome(r) === 'partial') {
    add(decisionBox, 'button', 'Retry live check').onclick = () => void run()
  }
  if (demo) {
    const changed = demo.slice(0, -1) + (demo.endsWith('9') ? '8' : '9')
    const explain = () => {
      tourStep.textContent = ['1 of 3 · Check the label', '2 of 3 · Make a decision', '3 of 3 · Inspect the evidence'][
        stage
      ]!
      hint.replaceChildren()
      if (stage === 0) {
        if (statusOf(r, 'issuerAuthority') === 'unknown')
          hint.append('This reader has no approved issuer for this passport. ')
        hint.append('What if the printed serial differs by one digit?')
        step.textContent = 'Try a mismatch'
      } else if (stage === 1) {
        const passport = add(hint, 'span', 'Passport')
        passport.className = 'serials'
        add(passport, 'code', demo)
        const label = add(hint, 'span', 'Label')
        label.className = 'serials'
        const printed = add(label, 'code', changed.slice(0, -1))
        add(printed, 'span', changed.slice(-1)).className = 'marked'
        hint.append('The signed record stayed the same. What should the warehouse do?')
        step.textContent = 'Switch to warehouse receiving'
      } else {
        hint.textContent =
          'The history score describes the records. The advice also considers the label and the job at hand. See the findings behind both.'
        step.textContent = 'Inspect the findings'
      }
    }
    explain()
    step.onclick = () => {
      if (stage === 0) {
        applyCode(changed)
        stage = 1
      } else if (stage === 1) {
        purpose = 'receiving'
        radios.get(purpose)!.checked = true
        update()
        stage = 2
      } else {
        summary.open = true
        evidence.open = true
        summary.querySelector('summary')!.focus()
        summary.scrollIntoView({ block: 'start' })
        return
      }
      explain()
    }
    // A manual change ends the scripted exercise. Keep the actual user choice.
    report.oninput = () => {
      tour.hidden = true
    }
  }
  const exportButton = add(report, 'button', 'Download report')
  exportButton.className = 'secondary'
  exportButton.onclick = () => saveFile(exportReport(r, false, purpose, comparison), 'passcheck.json')
  if (r.sample) {
    const build = add(report, 'a', 'Use this in your own app ↗')
    build.href = 'https://github.com/vincemedia/expo-dpp-verifier#build-your-own-verifier'
  }
  report.focus({ preventScroll: true })
}
async function run() {
  reset()
  const controller = (active = new AbortController())
  display('checking')
  byId('cancel').focus()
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
    if (controller === active) {
      display('start')
      const alert = byId('error')
      alert.textContent = error instanceof Error ? error.message : 'Could not check the passport.'
      alert.hidden = false
      alert.scrollIntoView({ block: 'nearest' })
    }
  } finally {
    if (controller === active) active = undefined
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
  link.focus()
}
again.onclick = () => {
  link.value = ''
  test.checked = false
  history.replaceState(null, '', location.pathname)
  reset()
  link.focus()
}
link.oninput = test.onchange = reset
const fragment = new URLSearchParams(location.hash.slice(1))
try {
  const input = fragment.get('link') ?? location.origin + location.pathname
  link.value = parseInput(input).requested
  test.checked = fragment.get('network') === 'test'
  start.insertBefore(byId('check'), byId('demo'))
} catch {}
reset()
