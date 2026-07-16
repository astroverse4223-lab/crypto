import { useCallback, useEffect, useRef, useState } from 'react'

export interface AsyncState<T> {
  data: T | undefined
  error: string | null
  loading: boolean
  refetch: () => void
}

/**
 * Run an async loader on mount and whenever `deps` change. Optionally poll on
 * an interval. Cancels stale results so out-of-order responses can't flicker.
 */
export function useAsync<T>(
  loader: () => Promise<T>,
  deps: unknown[],
  options: { pollMs?: number; enabled?: boolean } = {}
): AsyncState<T> {
  const { pollMs, enabled = true } = options
  const [data, setData] = useState<T>()
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(enabled)
  const reqId = useRef(0)

  const run = useCallback(async () => {
    if (!enabled) return
    const id = ++reqId.current
    setLoading(true)
    try {
      const result = await loader()
      if (id === reqId.current) {
        setData(result)
        setError(null)
      }
    } catch (e) {
      if (id === reqId.current) setError((e as Error).message ?? 'Request failed')
    } finally {
      if (id === reqId.current) setLoading(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps])

  useEffect(() => {
    void run()
    if (!pollMs || !enabled) return
    const t = setInterval(() => void run(), pollMs)
    return () => clearInterval(t)
  }, [run, pollMs, enabled])

  return { data, error, loading, refetch: run }
}

/** Debounce a rapidly-changing value (e.g. a search box). */
export function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(t)
  }, [value, delay])
  return debounced
}
