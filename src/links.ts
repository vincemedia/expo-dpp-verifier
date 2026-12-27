import { expo } from '../app.json'
import { parseInput } from './identity'

// Quick Scan is a navigation action only. Never accept a passport or options on it.
export function isQuickScan(url: string | null) {
  return url === expo.scheme + '://scan'
}

// A check URL can only prefill a recognised public link. Never enter exact mode on its behalf.
export function incomingLink(url: string | null) {
  if (!url || url.length > 4096) return
  const origin = process.env.EXPO_PUBLIC_PASSPORT_ORIGIN
  if (origin && origin.startsWith('https://') && url.startsWith(origin + '/')) {
    try {
      const path = new URL(url).pathname
      if (/^\/(01|passport|u)\//.test(path)) return parseInput(url).requested
    } catch {}
    return
  }
  if (!url.startsWith(expo.scheme + '://check?')) return
  try {
    const links = new URL(url).searchParams.getAll('link')
    if (links.length === 1) return parseInput(links[0]!).requested
  } catch {}
}
