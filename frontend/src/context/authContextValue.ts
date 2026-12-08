import { createContext, useContext } from 'react'
import type { OrganizationResponse, TokenResponse, UserResponse } from '../types/api'

export interface AuthContextValue {
  user: UserResponse | null
  organizations: OrganizationResponse[]
  activeOrgId: string
  setActiveOrgId: (orgId: string) => void
  loading: boolean
  signInWithTokens: (tokens: TokenResponse) => Promise<void>
  logout: () => Promise<void>
  refreshAccount: () => Promise<void>
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
