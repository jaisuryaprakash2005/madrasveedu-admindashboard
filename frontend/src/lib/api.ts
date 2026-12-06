import { API_BASE, isDemoMode } from './demo/config'

const TOKEN_KEY = 'mv_admin_token'

export function getToken(): string | null {
  try {
    return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null, remember = false) {
  try {
    sessionStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(TOKEN_KEY)
    if (token) (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token)
  } catch {
    // storage unavailable
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** Called when the admin session expires so the app can return to the login screen. */
let onUnauthorized: (() => void) | null = null
export const setUnauthorizedHandler = (fn: () => void) => {
  onUnauthorized = fn
}

/** Fired after approve/reject/delete so the sidebar's pending count refreshes immediately. */
export const QUEUE_CHANGED = 'mv:queue-changed'
export const notifyQueueChanged = () => window.dispatchEvent(new Event(QUEUE_CHANGED))

function handleUnauthorized(path: string) {
  if (!path.startsWith('/auth/login')) {
    setToken(null)
    onUnauthorized?.()
  }
}

/**
 * Calls MV-Admin/backend under /api/admin. When no backend is reachable (demo mode),
 * the same call is answered by an in-browser mock with dummy data instead.
 */
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  if (await isDemoMode()) {
    const { demoApi } = await import('./demo/mockApi')
    try {
      const data = await demoApi<T>(path, options)
      if (path.startsWith('/properties/') && (options.method === 'PATCH' || options.method === 'DELETE')) notifyQueueChanged()
      return data
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) handleUnauthorized(path)
      throw err
    }
  }

  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const isFormData = typeof FormData !== 'undefined' && options.body instanceof FormData
  if (options.body !== undefined && !isFormData) headers['Content-Type'] = 'application/json'

  let res: Response
  try {
    res = await fetch(`${API_BASE}/api/admin${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : isFormData ? (options.body as FormData) : JSON.stringify(options.body),
    })
  } catch {
    throw new ApiError(0, 'Unable to reach the admin server')
  }
  const data = (await res.json().catch(() => ({}))) as { message?: string }
  if (!res.ok) {
    if (res.status === 401) handleUnauthorized(path)
    throw new ApiError(res.status, data.message ?? 'Something went wrong')
  }
  if (path.startsWith('/properties/') && (options.method === 'PATCH' || options.method === 'DELETE')) notifyQueueChanged()
  return data as T
}
