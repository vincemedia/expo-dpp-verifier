import { useCallback, useEffect, useRef, useState } from 'react'
import type { Verifier, CheckOptions, Result, Preview } from '@passcheck/verifier-core'

type State =
  | { status: 'idle' }
  | { status: 'checking'; message: string; preview?: Preview }
  | { status: 'done'; result: Result }
  | { status: 'error'; error: unknown }

export function useVerifier(client: Verifier) {
  const task = useRef<AbortController | null>(null)
  const [state, setState] = useState<State>({ status: 'idle' })
  const stop = useCallback(() => {
    task.current?.abort()
    task.current = null
  }, [])
  useEffect(() => stop, [client, stop])
  const cancel = useCallback(() => {
    stop()
    setState({ status: 'idle' })
  }, [stop])
  const check = useCallback(
    async (link: string, options: Omit<CheckOptions, 'signal' | 'progress' | 'retrying'> = {}) => {
      stop()
      const active = new AbortController()
      task.current = active
      let preview: Preview | undefined
      setState({ status: 'checking', message: 'Finding the passport' })
      try {
        const result = await client.verify(link, {
          ...options,
          signal: active.signal,
          progress(message, _, product) {
            if (task.current !== active) return
            if (product) preview = product
            setState({ status: 'checking', message, preview })
          }
        })
        if (task.current === active) setState({ status: 'done', result })
      } catch (error) {
        if (task.current === active) setState({ status: 'error', error })
      } finally {
        if (task.current === active) task.current = null
      }
    },
    [client, stop]
  )
  return { state, check, cancel }
}
