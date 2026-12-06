import { useEffect, useState } from 'react'
import { DEMO_MODE_EVENT, demoModeNow, isDemoMode } from './config'

/** true = dummy data, false = real backend, null = still checking. */
export function useDemoMode(): boolean | null {
  const [demo, setDemo] = useState<boolean | null>(demoModeNow)
  useEffect(() => {
    let alive = true
    const sync = () => { if (alive) setDemo(demoModeNow()) }
    window.addEventListener(DEMO_MODE_EVENT, sync)
    isDemoMode().then((d) => { if (alive) setDemo(d) })
    return () => { alive = false; window.removeEventListener(DEMO_MODE_EVENT, sync) }
  }, [])
  return demo
}
