import { useState, useEffect, useCallback } from 'react'

export function errorMessage(e: unknown): string {
  return e instanceof Error && e.message ? e.message : '読み込みに失敗しました'
}

type Result<T> = {
  load: () => Promise<T>
  tick: number
  data: T | null
  error: string
}

// 読み込み中・失敗・成功と、再読み込み(reload)をまとめて扱う。
// load は useCallback などで参照を安定させて渡す(参照が変わると読み直す)
export function useLoad<T>(load: () => Promise<T>) {
  const [result, setResult] = useState<Result<T> | null>(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let cancelled = false
    load().then(
      data => { if (!cancelled) setResult({ load, tick, data, error: '' }) },
      e => { if (!cancelled) setResult({ load, tick, data: null, error: errorMessage(e) }) },
    )
    return () => { cancelled = true }
  }, [load, tick])

  // 現在の load / tick に対する結果が届くまでは「読み込み中」
  const settled = result !== null && result.load === load && result.tick === tick
  const reload = useCallback(() => setTick(t => t + 1), [])

  return {
    data: settled ? result.data : null,
    error: settled ? result.error : '',
    loading: !settled,
    reload,
  }
}
