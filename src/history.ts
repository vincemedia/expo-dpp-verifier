import type { Result } from './verify'
export const historyKey = 'passcheck.history.1'
export function mergeHistory(items: Result[], next: Result) {
  const updated = [next, ...items.filter(r => r.subject !== next.subject || r.network !== next.network)].slice(0, 20)
  // Keep each AsyncStorage value well below Android's cursor window.
  while (updated.length > 1 && JSON.stringify(updated).length > 420000) updated.pop()
  return updated
}
export function readHistory(raw: string | null): Result[] {
  try {
    const list = JSON.parse(raw ?? '[]')
    if (Array.isArray(list))
      return list
        .filter(
          r =>
            r?.report?.reportVersion === '2' &&
            typeof r.subject === 'string' &&
            typeof r.name === 'string' &&
            Array.isArray(r.entries) &&
            r.entries.length &&
            Array.isArray(r.report.checks) &&
            Array.isArray(r.facts) &&
            r.report.observations
        )
        .slice(0, 20)
  } catch {}
  return []
}
