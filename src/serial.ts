// Treat OCR as untrusted input. Never rank by the expected serial or silently
// correct confusable characters. The reader must review what is on the label.
export function serialCandidates(lines: string[]) {
  const marked = new Set<string>(),
    other = new Set<string>()
  const prefix =
    /^(?:s\s*\/?\s*n|serial(?:\s*(?:no\.?|number|nr\.?))?|seriennummer|n[uú]mero de serie|numéro de série)(?:\s*[:#=]\s*|\s+|$)/i
  let next = false
  for (const raw of lines.slice(0, 100)) {
    const line = raw.trim()
    const match = prefix.exec(line)
    const value = line.slice(match?.[0].length ?? 0)
    const labelled = next || !!match
    next = !!match && !value
    if (!/^[\p{Letter}\p{Number}][\p{Letter}\p{Number} ./_-]{0,63}$/u.test(value)) continue
    if (labelled) marked.add(value)
    else if (/^[A-Za-z0-9._-]{3,40}$/.test(value) && /\d/.test(value)) other.add(value)
  }
  return [...(marked.size ? marked : other)].slice(0, 5)
}
