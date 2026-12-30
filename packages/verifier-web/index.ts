import { evidencePanels, experimentPanel } from './evidence'
import {
  createVerifier,
  checkProofOnline,
  compareProofLabel,
  canCheckOnline,
  labelMessages,
  proofPrivacy,
  PublicationPending,
  evidenceSummary,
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
import { catalogue, trial, snapshots } from '../../src/brc280/catalogue'
import { sections, historySummary } from '../../src/brc280/details'
import { adviceFor, type BranchReport } from '../../src/brc280/passport'
import { EvidenceError } from '../../src/identity'
import { expo } from '../../app.json'
import { add } from './ui'
import { walkthrough } from './tour'
import { progressView } from './progress'
const byId = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const verifier = createVerifier({
  trustProviders: configuredDirectories({
    async getItem(key) {
      return localStorage.getItem(key)
    },
    async setItem(key, value) {
      localStorage.setItem(key, value)
    }
  })
})
const client = catalogue(verifier)
const link = byId<HTMLInputElement>('link'),
  test = byId<HTMLInputElement>('test'),
  report = byId('report'),
  progress = progressView(byId('progress')),
  handoff = byId<HTMLAnchorElement>('handoff')
const start = byId('start'),
  pending = byId('pending'),
  again = byId('again'),
  error = byId('error')
let active: AbortController | undefined
function display(view: 'start' | 'checking' | 'result') {
  start.hidden = view !== 'start'
  if (view !== 'checking' && !pending.hidden) progress.clear()
  pending.hidden = view !== 'checking'
  report.hidden = again.hidden = view !== 'result'
  byId('build').hidden = view === 'result'
  error.hidden = true
  if (view !== 'start') window.scrollTo(0, 0)
}
function reset() {
  active?.abort()
  active = undefined
  display('start')
  report.replaceChildren()
  handoff.hidden = true
  try {
    const id = parseInput(link.value)
    handoff.href = expo.scheme + '://check?link=' + encodeURIComponent(id.requested)
    handoff.hidden = test.checked
  } catch {}
}
function show(r: Result, offline = false, pin?: string) {
  const id = identify(r.subject)
  let comparison: Comparison = 'unchecked',
    purpose = defaultPurpose()
  report.replaceChildren()
  display('result')
  const findings = add(report, 'div')
  findings.className = 'findings'
  add(
    findings,
    'small',
    [
      offline ? 'OFFLINE FILE' : '',
      r.sample ? 'FICTIONAL SAMPLE' : '',
      r.network === 'test' ? 'TESTNET' : 'MAINNET',
      scopeOf(r.subject).toUpperCase()
    ]
      .filter(Boolean)
      .join(' · ')
  )
  add(findings, 'h2', r.name)
  const passed = core.filter(k => statusOf(r, k) === 'pass').length
  const score = add(findings, 'div', titles[outcome(r)] + ' · ' + passed + '/' + core.length)
  score.className = 'score ' + outcome(r)
  const decisionBox = add(findings, 'div')
  decisionBox.className = 'decision'
  decisionBox.setAttribute('aria-live', 'polite')
  const context = add(decisionBox, 'small')
  const title = add(decisionBox, 'h3'),
    advice = add(decisionBox, 'p')
  const details = (name: string) => {
    const box = add(findings, 'details')
    add(box, 'summary', name)
    return box
  }
  let labelMismatch = false
  if (offline && canCheckOnline(r)) {
    const compareBox = details('Compare with product')
    const field = add(add(compareBox, 'label', 'Paste the product QR link'), 'input')
    field.autocomplete = 'off'
    field.autocapitalize = 'off'
    const compare = add(compareBox, 'button', 'Compare IDs')
    const message = add(compareBox, 'p')
    message.setAttribute('role', 'status')
    field.oninput = () => {
      message.textContent = ''
      labelMismatch = false
      update()
    }
    compare.onclick = () => {
      const result = compareProofLabel(r, field.value)
      labelMismatch = result === 'mismatch'
      message.textContent = labelMessages[result]
      update()
    }
    field.onkeydown = e => {
      if (e.key === 'Enter') compare.click()
    }
    const live = add(findings, 'div')
    add(live, 'small', proofPrivacy)
    const online = add(live, 'button', 'Check this proof online')
    const status = add(live, 'div')
    status.setAttribute('role', 'status')
    online.onclick = async () => {
      if (active) {
        active.abort()
        return
      }
      const request = (active = new AbortController())
      online.textContent = 'Cancel check'
      status.textContent = 'Checking the signed history…'
      try {
        const answer = await checkProofOnline(verifier, r.bundle, request.signal, undefined, label => {
          status.textContent = label + '…'
        })
        if (active !== request) return
        const current = answer.current
        status.replaceChildren()
        add(status, 'strong', answer.message)
        const summary = evidenceSummary(current)
        add(status, 'p', summary.issuer + ' · ' + summary.publication)
        add(
          status,
          'small',
          'File v' + r.entries.length + ' · Public v' + current.entries.length + ' · ' + current.report.checkedAt
        )
        add(status, 'button', 'Download online report').onclick = () =>
          saveFile(
            exportReport(current, false, purpose, labelMismatch ? 'mismatch' : comparison),
            'passcheck-online.json'
          )
      } catch (e) {
        status.textContent = request.signal.aborted
          ? 'Check cancelled.'
          : e instanceof Error
            ? e.message
            : 'Could not check the public records.'
      } finally {
        if (active === request) active = undefined
        online.textContent = 'Check online again'
      }
    }
  }
  const code = id.serial ?? id.lot
  let applyCode: (value: string, scripted?: boolean) => void = () => {}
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
    applyCode = (value, scripted) => {
      input.value = value
      comparison = !input.value.trim() ? 'unchecked' : input.value === code ? 'match' : 'mismatch'
      match.textContent =
        comparison === 'match'
          ? 'Codes match'
          : comparison === 'mismatch'
            ? 'Codes differ'
            : scripted
              ? ''
              : 'Enter the printed code.'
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
  const support = add(findings, 'div')
  function update() {
    const decision = guidance(r, purpose, labelMismatch ? 'mismatch' : comparison, offline)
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
  const summary = details('History and issuer checks')
  add(summary, 'small', r.subject)
  for (const k of [...core, 'issuerAuthority', 'schema'] as const)
    add(summary, 'p', descriptions[k][0] + ' · ' + labels[statusOf(r, k)])
  if (r.issuerRevoked) add(summary, 'p', 'Issuer key revoked')
  if (r.issuer && statusOf(r, 'issuerAuthority') === 'pass') add(summary, 'p', 'Issuer · ' + r.issuer)
  for (const s of r.trustSources ?? []) add(summary, 'small', s.id + ' · ' + s.status)
  add(summary, 'small', recency(r) + ' · ' + r.report.checkedAt)
  evidencePanels(findings, r, saveFile, pin)
  const evidence = details('Full evidence report')
  for (const check of r.report.checks) {
    const item = add(evidence, 'details')
    add(item, 'summary', descriptions[check.name][0] + ' · ' + labels[check.status])
    add(item, 'p', descriptions[check.name][1])
  }
  if (r.bundle) {
    add(
      evidence,
      'p',
      'The evidence file includes public identifiers and signed records for replay. It excludes your comparison and the live findings.'
    )
    add(evidence, 'button', 'Download evidence file').onclick = () => saveFile(r.bundle, 'passcheck-evidence.json')
  }
  if (!offline && outcome(r) === 'partial') {
    add(decisionBox, 'button', 'Retry live check').onclick = () => void run()
  }
  const exportButton = add(findings, 'button', 'Download report')
  exportButton.className = 'secondary'
  exportButton.onclick = () =>
    saveFile(exportReport(r, offline, purpose, labelMismatch ? 'mismatch' : comparison), 'passcheck.json')
  if (r.sample) {
    const build = add(findings, 'a', 'Use this in your own app ↗')
    build.href = 'https://github.com/vincemedia/expo-dpp-verifier#build-your-own-verifier'
  }
  // The illustration shows a simulated label ending in 9. Only offer this
  // exercise on the live, active sample with the expected starting digit.
  if (
    !pin &&
    !offline &&
    r.sample &&
    id.serial?.endsWith('8') &&
    purpose === 'purchase' &&
    outcome(r) === 'passed' &&
    !r.issuerRevoked &&
    statusOf(r, 'issuerAuthority') !== 'fail' &&
    r.report.observations.latestState === 'observed' &&
    r.entries.at(-1)?.op !== 'RETIRE'
  ) {
    walkthrough(findings, r, id.serial, (printed, receiving) => {
      purpose = receiving ? 'receiving' : 'purchase'
      radios.get(purpose)!.checked = true
      applyCode(printed, true)
    })
    return
  }
  report.focus({ preventScroll: true })
}
function saveFile(data: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function showBranch(r: BranchReport) {
  display('result')
  const box = add(report, 'div')
  box.className = 'findings'
  add(box, 'small', 'BRC-280 · Testnet · Offline snapshot')
  add(box, 'h2', String(r.product?.name ?? 'Product passport'))
  const card = add(box, 'div')
  card.className = 'decision'
  const [title, advice] = adviceFor(r)
  add(card, 'h3', title)
  add(card, 'p', advice)
  const serial = r.product?.serialNumber
  if (typeof serial === 'string') add(card, 'strong', 'Serial · ' + serial)
  add(box, 'p', historySummary(r))
  if (r.passportId === trial.enrollment.trust.passportId) experimentPanel(box)
  for (const group of sections(r)) {
    const panel = add(box, 'details')
    add(panel, 'summary', group.title)
    for (const [name, value] of group.rows) {
      add(panel, 'small', name)
      add(panel, 'p', value)
    }
  }
  const proof = snapshots.find(row => row.enrollment.trust.assetId === r.assetId)?.proof
  if (proof) add(box, 'button', 'Save public proof').onclick = () => saveFile(proof, 'passcheck-public.json')
  const reportButton = add(box, 'button', 'Download report')
  reportButton.className = 'secondary'
  reportButton.onclick = () => saveFile(r, 'passcheck-report.json')
  report.focus({ preventScroll: true })
}
async function run(file?: File) {
  reset()
  const controller = (active = new AbortController())
  progress.start(test.checked)
  display('checking')
  byId('cancel').focus()
  try {
    if (file && (!file.size || file.size > 6_000_000)) throw new EvidenceError('Choose a proof file under 6 MB.')
    const result = file
      ? await client.replay(JSON.parse(await file.text()), controller.signal)
      : await client.verify(link.value, {
          signal: controller.signal,
          network: test.checked ? 'test' : 'main',
          progress: (...args) => {
            if (active === controller) progress.update(...args)
          }
        })
    if (controller === active) {
      const pin =
        !file && linked && linked.input === link.value && linked.test === test.checked ? linked.record : undefined
      if (pin && (result.kind !== 'legacy' || !result.report.entries.some(e => e.id + ':' + e.out === pin)))
        throw new EvidenceError('The requested version is missing. Confirm the original link with the issuer.')
      if (result.kind === 'brc280') showBranch(result.report)
      else show(result.report, !!file, pin)
    }
  } catch (error) {
    if (controller === active) {
      display('start')
      const alert = byId('error')
      alert.textContent =
        file && !(error instanceof EvidenceError)
          ? 'Could not verify this file. Choose a Passcheck public evidence file.'
          : error instanceof Error
            ? error.message
            : 'Could not check the passport.'
      if (error instanceof PublicationPending) add(alert, 'button', 'Check again').onclick = () => void run()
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
const upload = byId<HTMLInputElement>('proof')
byId('openProof').onclick = () => upload.click()
upload.onchange = () => {
  const file = upload.files?.[0]
  upload.value = ''
  if (file) void run(file)
}
byId('trial').onclick = () => {
  link.value = trial.enrollment.trust.passportId
  test.checked = true
  void run()
}
byId('sample').onclick = () => {
  link.value = SAMPLE
  test.checked = false
  void run()
}
byId('cancel').onclick = () => {
  reset()
  manual.open = true
  link.focus()
}
again.onclick = () => {
  link.value = ''
  test.checked = false
  linked = undefined
  history.replaceState(null, '', location.pathname)
  reset()
  manual.open = true
  link.focus()
}
link.oninput = test.onchange = reset
const manual = byId<HTMLDetailsElement>('manual')
let linked: { input: string; test: boolean; record: string } | undefined
const fragment = new URLSearchParams(location.hash.slice(1))
try {
  const input = fragment.get('link') ?? location.origin + location.pathname
  link.value = parseInput(input).requested
  test.checked = fragment.get('network') === 'test'
  const record = fragment.get('record')
  if (record) linked = { input: link.value, test: test.checked, record }
  manual.open = true
} catch {}
reset()
