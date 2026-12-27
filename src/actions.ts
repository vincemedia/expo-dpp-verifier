import { identify } from './identity'
import { outcome, statusOf, type Result } from './verify'
import type { Comparison } from './assessment'

export const actionLabels = {
  manual: 'Read the manual',
  warranty: 'Check warranty options',
  recall: 'Check for recalls',
  repair: 'Find a repair service',
  parts: 'Find spare parts',
  care: 'Care instructions',
  recycling: 'Find a recycling point'
}
type Target = { kind: keyof typeof actionLabels; url: string; gtin?: string; subject?: string; issuerKey?: string }
export type ActionConfig = { origins: string[]; links: Target[] }
export function productActions(
  r: Result,
  comparison: Comparison = 'unchecked',
  config: ActionConfig = JSON.parse(process.env.EXPO_PUBLIC_PRODUCT_ACTIONS || '{"origins":[],"links":[]}')
) {
  if (
    outcome(r) !== 'passed' ||
    r.issuerRevoked ||
    r.network !== 'main' ||
    r.offline ||
    comparison === 'mismatch' ||
    r.entries.at(-1)?.op === 'RETIRE' ||
    r.report.observations.latestState !== 'observed'
  )
    return []
  const id = identify(r.subject)
  return config.links.flatMap(link => {
    if (
      !Object.hasOwn(actionLabels, link.kind) ||
      (link.gtin != null && link.gtin !== id.gtin) ||
      (link.subject != null && link.subject !== r.subject) ||
      (link.issuerKey != null && (statusOf(r, 'issuerAuthority') !== 'pass' || link.issuerKey !== r.entries[0]?.actor))
    )
      return []
    try {
      const url = new URL(link.url)
      if (url.protocol !== 'https:' || url.username || url.password || !config.origins.includes(url.origin)) return []
      return [{ kind: link.kind, label: actionLabels[link.kind], url: url.href, host: url.host }]
    } catch {
      return []
    }
  })
}
