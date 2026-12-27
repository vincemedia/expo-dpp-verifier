import { core, statusOf, type Result } from '../verifier-core'
import { add } from './ui'

/** One finding per view. The containing report owns the comparison and policy. */
export function walkthrough(
  report: HTMLElement,
  r: Result,
  serial: string,
  select: (printed: string, receiving: boolean) => void
) {
  const view = document.createElement('div')
  view.className = 'tour'
  report.before(view)
  const resume = document.createElement('button')
  resume.textContent = 'Back to walkthrough'
  resume.className = 'text back'
  report.prepend(resume)
  const changed = serial.slice(0, -1) + '9'
  const steps = [
    { art: 'history', title: 'History checks passed', action: 'Try a mismatch' },
    { art: 'compare', title: 'One digit differs', action: 'What should I do?' },
    { art: 'hold', title: 'Hold this delivery', action: 'View full report' }
  ]
  function focus(target: HTMLElement) {
    target.tabIndex = -1
    target.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }
  function showReport() {
    view.hidden = true
    report.hidden = false
    focus(report)
  }
  function show(index: number) {
    const step = steps[index]!
    view.replaceChildren()
    report.hidden = true
    view.hidden = false
    select(index ? changed : '', index === 2)
    const rail = add(view, 'div')
    rail.className = 'rail'
    rail.setAttribute('aria-hidden', 'true')
    steps.forEach((_, i) => {
      add(rail, 'span').classList.toggle('filled', i <= index)
    })
    const intro = add(view, 'div')
    intro.className = 'inline'
    add(intro, 'span', r.name + ' · Sample')
    const position = index + 1 + ' of ' + steps.length
    add(intro, 'span', position)
    const scene = add(view, 'div')
    scene.className = 'scene'
    add(scene, 'div').className = 'art ' + step.art
    const heading = add(scene, 'h1', step.title)
    heading.setAttribute('aria-label', position + ' · ' + step.title)
    const score = core.length + '/' + core.length
    const note = add(scene, 'p')
    const facts = add(scene, 'div')
    facts.className = 'facts'
    if (index === 0) {
      note.textContent =
        statusOf(r, 'issuerAuthority') !== 'pass' || !r.issuer
          ? 'We couldn’t confirm who issued this passport.'
          : 'Now compare the serial on the label.'
      const track = add(facts, 'div')
      track.className = 'checks'
      track.setAttribute('aria-hidden', 'true')
      for (const _ of core) add(track, 'span')
      add(facts, 'strong', core.length + ' of ' + core.length + ' passed').className = 'passed'
    } else {
      note.textContent =
        index === 1
          ? 'This passport may belong to another item.'
          : 'Ask the supplier for a passport that matches the label.'
      const data = add(facts, 'div')
      data.className = 'comparison'
      if (index === 1) {
        for (const [name, value] of [
          ['Passport', serial],
          ['Label', changed]
        ] as const) {
          const row = add(data, 'div')
          add(row, 'span', name)
          const code = add(row, 'code', value.slice(0, -1))
          add(code, 'mark', value.slice(-1))
        }
        add(facts, 'strong', score + ' history checks passed').className = 'passed tick'
      } else {
        for (const [label, result, color] of [
          ['History', score + ' passed', 'passed tick'],
          ['Serial', 'Mismatch', 'failed cross']
        ] as const) {
          const row = add(data, 'div')
          add(row, 'span', label)
          add(row, 'strong', result).className = color
        }
      }
    }
    const nav = add(view, 'div')
    nav.className = 'nav'
    if (index) {
      const back = add(nav, 'button')
      back.className = 'secondary back'
      back.setAttribute('aria-label', 'Previous step')
      back.onclick = () => show(index - 1)
    }
    const next = add(nav, 'button', step.action)
    next.className = 'next'
    next.onclick = () => (index === steps.length - 1 ? showReport() : show(index + 1))
    const more = add(view, 'button', index === 2 ? 'Start over' : 'View full report')
    more.className = 'text'
    more.onclick = index === 2 ? () => show(0) : showReport
    resume.onclick = () => show(index)
    focus(heading)
  }
  // Manual work supersedes the example. Never overwrite a reader's edits on return.
  report.addEventListener(
    'input',
    () => {
      resume.hidden = true
    },
    { once: true }
  )
  show(0)
}
