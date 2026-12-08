import type { ApiErrorEnvelope, TokenResponse } from '../types/api'

const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? ''

const ACCESS_KEY = 'dogo_access_token'
const REFRESH_KEY = 'dogo_refresh_token'

export class ApiError extends Error {
  status: number
  code: string
  requestId?: string | null
  details?: { location?: (string | number)[]; message: string; type?: string }[]

  constructor(
    status: number,
    message: string,
    code = 'REQUEST_ERROR',
    requestId?: string | null,
    details?: { location?: (string | number)[]; message: string; type?: string }[],
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.requestId = requestId
    this.details = details
  }
}

export function getStoredTokens(): { accessToken: string | null; refreshToken: string | null } {
  return {
    accessToken: localStorage.getItem(ACCESS_KEY),
    refreshToken: localStorage.getItem(REFRESH_KEY),
  }
}

export function setStoredTokens(tokens: { access_token: string; refresh_token: string } | null): void {
  if (!tokens) {
    localStorage.removeItem(ACCESS_KEY)
    localStorage.removeItem(REFRESH_KEY)
    return
  }
  localStorage.setItem(ACCESS_KEY, tokens.access_token)
  localStorage.setItem(REFRESH_KEY, tokens.refresh_token)
}

type AuthFailureListener = () => void
let onAuthFailure: AuthFailureListener | null = null

export function setAuthFailureListener(listener: AuthFailureListener | null): void {
  onAuthFailure = listener
}

let refreshPromise: Promise<string | null> | null = null

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise
  const { refreshToken } = getStoredTokens()
  if (!refreshToken) return null

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      })
      if (!res.ok) {
        setStoredTokens(null)
        onAuthFailure?.()
        return null
      }
      const data = (await res.json()) as TokenResponse
      setStoredTokens(data)
      return data.access_token
    } catch {
      return null
    } finally {
      refreshPromise = null
    }
  })()

  return refreshPromise
}

async function parseError(res: Response): Promise<ApiError> {
  let payload: Partial<ApiErrorEnvelope> | null = null
  try {
    payload = (await res.json()) as ApiErrorEnvelope
  } catch {
    payload = null
  }
  if (payload?.error) {
    const firstDetail = payload.error.details?.[0]?.message
    const msg =
      payload.error.code === 'VALIDATION_ERROR' && firstDetail
        ? `${payload.error.message} (${firstDetail})`
        : payload.error.message
    return new ApiError(res.status, msg, payload.error.code, payload.error.request_id, payload.error.details)
  }
  return new ApiError(res.status, res.statusText || `HTTP ${res.status}`)
}

export interface RequestOptions extends Omit<RequestInit, 'headers'> {
  auth?: boolean
  headers?: Record<string, string>
  retryOn401?: boolean
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { auth = true, headers = {}, retryOn401 = true, ...init } = options
  const finalHeaders: Record<string, string> = { ...headers }

  if (init.body && typeof init.body === 'string' && !finalHeaders['Content-Type']) {
    finalHeaders['Content-Type'] = 'application/json'
  }

  if (auth) {
    const { accessToken } = getStoredTokens()
    if (accessToken) {
      finalHeaders.Authorization = `Bearer ${accessToken}`
    }
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: finalHeaders,
  })

  if (res.status === 401 && auth && retryOn401) {
    const nextToken = await refreshAccessToken()
    if (nextToken) {
      return apiRequest<T>(path, { ...options, retryOn401: false })
    }
  }

  if (!res.ok) {
    throw await parseError(res)
  }

  if (res.status === 204) {
    return undefined as T
  }

  const text = await res.text()
  if (!text) return undefined as T
  return JSON.parse(text) as T
}

export async function apiDownloadBlob(path: string): Promise<{ blob: Blob; filename: string }> {
  const { accessToken } = getStoredTokens()
  const headers: Record<string, string> = {}
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  let res = await fetch(`${API_BASE}${path}`, { headers })
  if (res.status === 401) {
    const nextToken = await refreshAccessToken()
    if (nextToken) {
      headers.Authorization = `Bearer ${nextToken}`
      res = await fetch(`${API_BASE}${path}`, { headers })
    }
  }

  if (!res.ok) {
    throw await parseError(res)
  }

  const disposition = res.headers.get('content-disposition') ?? ''
  const match = disposition.match(/filename="?([^";]+)"?/i)
  return {
    blob: await res.blob(),
    filename: match?.[1] ?? 'document',
  }
}
