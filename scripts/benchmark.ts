import { createVerifier } from '../src/client'
import { SAMPLE } from '../src/identity'
import type { Result } from '../src/verify'
import { outcome } from '../src/verify'
async function main() {
  const verifier = createVerifier()
  const link = process.argv[2] ?? SAMPLE
  let previous: Result | undefined
  const original = globalThis.fetch
  let requests = 0
  globalThis.fetch = (...args) => {
    requests++
    return original(...args)
  }
  try {
    for (const run of ['cold', 'repeat']) {
      const start = performance.now()
      let previewMs: number | undefined
      requests = 0
      previous = await verifier.verify(link, {
        previous,
        progress: (_, __, p) => {
          if (p) previewMs = Math.round(performance.now() - start)
        }
      })
      console.log({
        run,
        previewMs,
        totalMs: Math.round(performance.now() - start),
        requests,
        entries: previous.entries.length,
        reused: previous.reusedCopies,
        history: outcome(previous)
      })
    }
  } finally {
    globalThis.fetch = original
  }
}
main().catch(e => {
  console.error(e.message)
  process.exitCode = 1
})
