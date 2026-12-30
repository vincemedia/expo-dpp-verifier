export function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') {
  const element = document.createElement(tag)
  element.textContent = text
  parent.append(element)
  return element
}

export function explain(parent: HTMLElement, file: boolean) {
  const open = add(parent, 'button', 'ⓘ')
  open.className = 'info'
  open.setAttribute('aria-label', 'Explain this result')
  open.setAttribute('aria-haspopup', 'dialog')
  const dialog = add(parent, 'dialog')
  dialog.setAttribute('aria-labelledby', 'check-help')
  add(dialog, 'h2', 'What does this check mean?').id = 'check-help'
  add(dialog, 'strong', file ? 'On this device' : 'History checks')
  add(
    dialog,
    'p',
    'We check digital signatures to see if someone changed a signed entry. We also check how the entries fit together.'
  )
  if (file) {
    add(dialog, 'strong', 'When you check online')
    add(dialog, 'p', 'We send the passport ID and record IDs to look for updates. Your file stays in this browser.')
  }
  add(dialog, 'strong', 'What you can check')
  add(
    dialog,
    'p',
    'A label can be copied. Compare the serial number on the item. Ask the maker if they issued the passport.'
  )
  add(dialog, 'button', 'Got it').onclick = () => dialog.close()
  open.onclick = () => dialog.showModal()
  dialog.onclick = e => {
    const rect = dialog.getBoundingClientRect()
    if (
      e.target === dialog &&
      (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)
    )
      dialog.close()
  }
  dialog.onclose = () => open.focus()
}
