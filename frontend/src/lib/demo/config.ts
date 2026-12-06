/**
 * Demo mode: lets the admin dashboard run as a static site (for example on GitHub Pages)
 * with dummy data and a demo login, while still using the real backend when one is reachable.
 *
 *   VITE_DEMO_MODE = auto (default) → ask the backend's /api/health; if it does not answer,
 *                                      switch to demo data. With a backend you never see dummy data.
 *                  = on              → always demo data (no backend needed)
 *                  = off             → never demo data (always the real backend)
 *
 * The demo email and password are compiled into the public JavaScript bundle, so only ever
 * use throwaway demo values here — never a real admin password.
 */
const env = import.meta.env

/** Optional absolute URL of a deployed MV-Admin backend, e.g. https://api.example.com */
export const API_BASE = String(env.VITE_API_URL ?? '').replace(/\/+$/, '')

const MODE = String(env.VITE_DEMO_MODE ?? 'auto').trim().toLowerCase()

export const DEMO_EMAIL = String(env.VITE_DEMO_ADMIN_EMAIL || 'demo@madrasveedu.com').trim().toLowerCase()
export const DEMO_PASSWORD = String(env.VITE_DEMO_ADMIN_PASSWORD || 'Demo@1234')
export const DEMO_NAME = String(env.VITE_DEMO_ADMIN_NAME || 'Demo Admin')
/** Token stored for a demo session. The real backend rejects it, so it can never unlock real data. */
export const DEMO_TOKEN = 'mv-demo-session'

export const DEMO_MODE_EVENT = 'mv:demo-mode'

/** Hosts that only serve static files (no backend possible on the same origin). */
const STATIC_HOST = /\.(github\.io|pages\.dev|netlify\.app|vercel\.app)$/i

/**
 * Public website link shown in the sidebar. Set VITE_PUBLIC_SITE_URL for a deployed site;
 * in local development it falls back to the MV-Website dev server. Empty = link hidden.
 */
export const PUBLIC_SITE_URL = String(env.VITE_PUBLIC_SITE_URL || (env.DEV ? 'http://localhost:5173' : '')).trim()

let probe: Promise<boolean> | null = null
let resolved: boolean | null = null

async function backendIsUp(): Promise<boolean> {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 5000)
  try {
    const res = await fetch(`${API_BASE}/api/health`, { signal: ctrl.signal, headers: { Accept: 'application/json' } })
    if (!res.ok) return false
    const data = (await res.json().catch(() => null)) as { ok?: boolean } | null
    return data?.ok === true
  } catch {
    return false
  } finally {
    clearTimeout(timer)
  }
}

/** Resolves to true when the dashboard should use dummy data. Checked once per page load. */
export function isDemoMode(): Promise<boolean> {
  if (!probe) {
    probe = (async () => {
      if (MODE === 'on' || MODE === 'true' || MODE === '1') return true
      if (MODE === 'off' || MODE === 'false' || MODE === '0') return false
      // Static hosts such as GitHub Pages can't serve /api on the same site, so skip the
      // probe there (it would only log a 404 error) unless a backend URL was configured.
      if (!API_BASE && STATIC_HOST.test(window.location.hostname)) return true
      const up = await backendIsUp()
      if (!up) console.info('[MV-Admin] No backend reachable — running in demo mode with dummy data.')
      return !up
    })().then((demo) => {
      resolved = demo
      window.dispatchEvent(new Event(DEMO_MODE_EVENT))
      return demo
    })
  }
  return probe
}

/** Synchronous answer once the check has finished (null while it is still running). */
export const demoModeNow = (): boolean | null => resolved
