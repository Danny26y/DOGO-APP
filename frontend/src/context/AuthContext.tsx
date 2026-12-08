import { useCallback, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { getStoredTokens, setAuthFailureListener, setStoredTokens } from '../api/client'
import { authApi, organizationsApi } from '../api/endpoints'
import type { OrganizationResponse, TokenResponse, UserResponse } from '../types/api'
import { AuthContext } from './authContextValue'

const ACTIVE_ORG_KEY = 'dogo_active_org_id'

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserResponse | null>(null)
  const [organizations, setOrganizations] = useState<OrganizationResponse[]>([])
  const [activeOrgId, setActiveOrgIdState] = useState<string>(() => localStorage.getItem(ACTIVE_ORG_KEY) ?? '')
  const [loading, setLoading] = useState(true)

  const setActiveOrgId = useCallback((orgId: string) => {
    setActiveOrgIdState(orgId)
    if (orgId) {
      localStorage.setItem(ACTIVE_ORG_KEY, orgId)
    } else {
      localStorage.removeItem(ACTIVE_ORG_KEY)
    }
  }, [])

  const clearSession = useCallback(() => {
    setStoredTokens(null)
    setUser(null)
    setOrganizations([])
  }, [])

  const refreshAccount = useCallback(async () => {
    const { accessToken } = getStoredTokens()
    if (!accessToken) {
      setUser(null)
      setOrganizations([])
      setLoading(false)
      return
    }
    try {
      const [me, orgs] = await Promise.all([authApi.me(), organizationsApi.list()])
      setUser(me)
      setOrganizations(orgs)
      setActiveOrgIdState((prev) => {
        if (prev && orgs.some((o) => o.id === prev)) return prev
        const first = orgs[0]?.id ?? ''
        if (first) localStorage.setItem(ACTIVE_ORG_KEY, first)
        return first
      })
    } catch {
      clearSession()
    } finally {
      setLoading(false)
    }
  }, [clearSession])

  useEffect(() => {
    setAuthFailureListener(clearSession)
    let cancelled = false
    const { accessToken } = getStoredTokens()
    if (!accessToken) {
      queueMicrotask(() => {
        if (!cancelled) setLoading(false)
      })
    } else {
      Promise.all([authApi.me(), organizationsApi.list()])
        .then(([me, orgs]) => {
          if (cancelled) return
          setUser(me)
          setOrganizations(orgs)
          setActiveOrgIdState((prev) => {
            if (prev && orgs.some((o) => o.id === prev)) return prev
            const first = orgs[0]?.id ?? ''
            if (first) localStorage.setItem(ACTIVE_ORG_KEY, first)
            return first
          })
        })
        .catch(() => {
          if (!cancelled) clearSession()
        })
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }
    return () => {
      cancelled = true
      setAuthFailureListener(null)
    }
  }, [clearSession])

  const signInWithTokens = useCallback(
    async (tokens: TokenResponse) => {
      setStoredTokens(tokens)
      setLoading(true)
      await refreshAccount()
    },
    [refreshAccount],
  )

  const logout = useCallback(async () => {
    const { refreshToken } = getStoredTokens()
    if (refreshToken) {
      try {
        await authApi.logout(refreshToken)
      } catch {
        // Ignore network errors during local logout cleanup
      }
    }
    clearSession()
  }, [clearSession])

  return (
    <AuthContext.Provider
      value={{
        user,
        organizations,
        activeOrgId,
        setActiveOrgId,
        loading,
        signInWithTokens,
        logout,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
