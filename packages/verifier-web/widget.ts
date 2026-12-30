import {
  createVerifier,
  core,
  statusOf,
  signerLevel,
  versions,
  guidance,
  defaultPurpose,
  organisationGaps,
  organisation,
  type Result,
  type RelatedReport
} from '../verifier-core'
import { add } from './ui'
import { claimPanel, timeline } from './claims'
import { fileNotice, fileProblem } from '../../src/filePresentation'

// A product page controls prefill only. Never accept findings from the host.
export class PasscheckVerifier extends HTMLElement {
  static observedAttributes = ['passport', 'network']
  private root = this.attachShadow({ mode: 'open' })
  private client = createVerifier()
  private request?: AbortController
  connectedCallback() {
    this.render()
  }
  disconnectedCallback() {
    this.request?.abort()
    this.client.clearCache()
  }
  attributeChangedCallback() {
    if (this.isConnected) this.render()
  }

  private render() {
    this.request?.abort()
    const sheet = document.createElement('link')
    sheet.rel = 'stylesheet'
    sheet.href = new URL('./widget.css', import.meta.url).href
    const host = document.createElement('main')
    this.root.replaceChildren(sheet, host)
    const network = this.getAttribute('network') ?? organisation.network ?? 'main'
    add(host, 'strong', organisation.name ?? 'Passcheck')
    if (network !== 'main' && network !== 'test') {
      add(host, 'p', 'Choose main or test as the network.')
      return
    }
    if (network === 'test') add(host, 'p', 'Test passport · For practice only')
    const input = add(add(host, 'label', 'Passport link'), 'input')
    input.type = 'text'
    input.autocomplete = 'off'
    input.inputMode = 'url'
    input.maxLength = 1024
    input.value = this.getAttribute('passport') ?? ''
    add(host, 'small', 'Checking online shares the public product ID with the passport service.')
    const check = add(host, 'button', 'Check passport')
    const file = add(host, 'input')
    file.type = 'file'
    file.accept = 'application/json,.json'
    file.hidden = true
    const pick = add(host, 'button', 'Open a proof file offline')
    pick.className = 'secondary'
    const feedback = add(host, 'p')
    feedback.setAttribute('role', 'status')
    const result = add(host, 'section')
    result.tabIndex = -1
    const clear = () => {
      this.request?.abort()
      this.request = undefined
      feedback.textContent = ''
      result.replaceChildren()
      check.textContent = 'Check passport'
      pick.disabled = false
    }
    input.oninput = clear
    pick.onclick = () => file.click()
    file.onchange = () => {
      const selected = file.files?.[0]
      file.value = ''
      if (selected) void run(selected)
    }
    input.onkeydown = e => {
      if (e.key === 'Enter') check.click()
    }
    check.onclick = () => {
      if (pick.disabled) {
        clear()
        feedback.textContent = 'Check cancelled.'
      } else void run()
    }
    const run = async (selected?: File) => {
      clear()
      if (!selected && !input.value.trim()) {
        feedback.textContent = 'Paste the link from the product label.'
        input.focus()
        return
      }
      const request = (this.request = new AbortController())
      const signal = request.signal
      pick.disabled = true
      check.textContent = 'Cancel check'
      feedback.textContent = selected ? 'Checking this file…' : 'Finding this passport…'
      try {
        if (selected && (!selected.size || selected.size > 6000000)) throw Error()
        const r = selected
          ? await this.client.replay(JSON.parse(await selected.text()), signal)
          : await this.client.verify(input.value, {
              network,
              signal,
              progress: step => {
                if (!signal.aborted) feedback.textContent = step + '…'
              }
            })
        if (signal.aborted) return
        feedback.textContent = ''
        this.show(result, r, signal)
        result.focus({ preventScroll: true })
        this.dispatchEvent(
          new CustomEvent('passcheck-complete', {
            detail: { network: r.network, offline: !!r.offline, entries: r.entries.length }
          })
        )
      } catch (error) {
        if (signal.aborted) return
        if (selected) {
          const issue = fileProblem(error)
          feedback.textContent = issue.title + '. ' + issue.body
        } else feedback.textContent = error instanceof Error ? error.message : 'Try again later.'
      } finally {
        if (!signal.aborted) {
          check.textContent = 'Check passport'
          pick.disabled = false
        }
      }
    }
  }
  private show(host: HTMLElement, r: Result, signal: AbortSignal) {
    add(
      host,
      'small',
      [
        r.sample ? 'Fictional sample' : '',
        r.network === 'test' ? 'Test passport' : 'Mainnet',
        r.offline ? 'Offline file' : 'Online check'
      ]
        .filter(Boolean)
        .join(' · ')
    )
    add(host, 'h2', r.name)
    const card = add(host, 'div')
    card.className = 'decision'
    card.setAttribute('aria-live', 'polite')
    const update = (related?: RelatedReport) => {
      card.replaceChildren()
      const decision = guidance(r, defaultPurpose(), 'unchecked', false, related)
      const local = r.offline ? fileNotice(r) : undefined
      add(card, 'h3', local?.title ?? decision.title)
      add(card, 'p', local?.body ?? decision.advice)
      if (!r.offline && !r.pending)
        add(
          card,
          'small',
          'History checks that passed · ' + core.filter(k => statusOf(r, k) === 'pass').length + ' of ' + core.length
        )
      add(card, 'small', signerLevel(r, related))
      const gaps = organisationGaps(r, false, related)
      if (gaps.length) add(card, 'p', gaps[0])
    }
    update()
    add(host, 'small', 'Checked ' + new Date(r.report.checkedAt).toLocaleString() + '. A copied label can still match.')
    const rows = versions(r)
    if (rows.length) {
      claimPanel(host, r, rows, update, signal)
      if (rows.length > 1) {
        const journey = add(host, 'details')
        add(journey, 'summary', 'Product journey')
        timeline(journey, r, rows)
      }
    }
    if (!r.offline) {
      const a = add(host, 'a', 'Open full verifier ↗')
      const url = new URL('./', import.meta.url)
      url.hash = new URLSearchParams({ link: r.subject, network: r.network }).toString()
      a.href = url.href
      a.rel = 'noopener noreferrer'
      a.target = '_blank'
    }
  }
}
if (!customElements.get('passcheck-verifier')) customElements.define('passcheck-verifier', PasscheckVerifier)
