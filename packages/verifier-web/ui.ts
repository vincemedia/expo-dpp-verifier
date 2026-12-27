export function add<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = '') {
  const element = document.createElement(tag)
  element.textContent = text
  parent.append(element)
  return element
}
