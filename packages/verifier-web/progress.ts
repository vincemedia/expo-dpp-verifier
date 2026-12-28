import { checkScene, checkScenes, checkSteps } from '../../src/checkArt'
import type { Progress } from '../verifier-core'
import { add } from './ui'

function illustrate(host: HTMLElement, scene: keyof typeof checkScenes) {
  // A record count or a retry can change without starting a new animation.
  if (host.dataset.scene === scene) return
  host.dataset.scene = scene
  const parser = new DOMParser()
  host.replaceChildren(
    ...checkScenes[scene].map(({ xml, dx, dy, tilt, slow }) => {
      const svg = parser.parseFromString(xml, 'image/svg+xml').documentElement
      const layer = document.createElement('div')
      layer.append(svg)
      if (dx || dy || tilt) {
        layer.className = 'moving'
        layer.style.setProperty('--dx', (dx / 320) * 100 + '%')
        layer.style.setProperty('--dy', (dy / 240) * 100 + '%')
        layer.style.setProperty('--tilt', tilt + 'deg')
        if (slow) layer.style.animationDuration = '3.2s'
      }
      return layer
    })
  )
}

export function progressView(host: HTMLElement) {
  const rail = add(host, 'div')
  rail.className = 'rail'
  rail.setAttribute('aria-hidden', 'true')
  const segments = checkSteps.map(() => add(rail, 'span'))
  const caption = add(host, 'div')
  caption.className = 'inline'
  const context = add(caption, 'span')
  const position = add(caption, 'span')
  const scene = add(host, 'div')
  scene.className = 'scene'
  const art = add(scene, 'div')
  art.className = 'checking-art'
  art.setAttribute('aria-hidden', 'true')
  const status = add(scene, 'div')
  status.setAttribute('role', 'status')
  status.setAttribute('aria-atomic', 'true')
  const heading = add(status, 'h1')
  const description = add(status, 'p')
  const update: Progress = (message, step, product) => {
    const sceneName = checkScene(step, message)
    illustrate(art, sceneName)
    segments.forEach((segment, i) => {
      segment.classList.toggle('filled', i < step)
      segment.classList.toggle('current', i === step)
    })
    position.textContent = step + 1 + ' of ' + checkSteps.length
    const title = checkSteps[step] ?? message
    if (heading.textContent !== title) heading.textContent = title
    if (sceneName === 'lookup') description.textContent = 'Searching by product code and serial number.'
    else if (product)
      description.textContent = product.name + ' · ' + product.count + (product.count === 1 ? ' entry' : ' entries')
    else if (step === 3 && message !== checkSteps[3])
      description.textContent = message.replace(/^Comparing public record /, 'Record ')
    else
      description.textContent =
        [
          'Searching the public index.',
          'Checking signatures and links between entries.',
          'Has anything changed since the last entry?',
          'Matching entries against a second copy.'
        ][step] ?? ''
  }
  return {
    update,
    clear() {
      // WebKit can keep animations alive inside a hidden ancestor.
      art.replaceChildren()
      delete art.dataset.scene
      heading.textContent = description.textContent = ''
    },
    start(test: boolean) {
      context.textContent = test ? 'Test passport' : 'Public records'
      update(checkSteps[0], 0)
    }
  }
}
