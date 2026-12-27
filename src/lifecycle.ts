// Display labels for an optional Studio extension inside a standard UPDATE.
// These are issuer statements, never a TRANSFER of control.
export const events = {
  sale: 'Sale recorded',
  repair: 'Repaired',
  refurbishment: 'Refurbished',
  recycling: 'Recycling recorded'
}
export function eventLabel(value: unknown) {
  return typeof value === 'string' && Object.hasOwn(events, value) ? events[value as keyof typeof events] : undefined
}
export function describeEvent(data: Record<string, unknown>) {
  const label = eventLabel(data.kind)
  const note = data.note ?? data.reason
  return label ? label + (typeof note === 'string' && note ? ' · ' + note : '') : note
}
