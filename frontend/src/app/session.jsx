import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchSession, login as apiLogin, logout as apiLogout } from '../api/auth.js'
import { onUnauthorized } from '../api/http.js'

export const SESSION_KEY = ['session']
const SessionContext = createContext(null)

/** Holds the signed-in user from GET /auth/me. The server stays the authority on every permission. */
export function SessionProvider({ children }) {
  const queryClient = useQueryClient()
  // Why the last session ended, so the login page can say so: 'logout' | 'expired' | null.
  const [endReason, setEndReason] = useState(null)

  const query = useQuery({ queryKey: SESSION_KEY, queryFn: fetchSession, staleTime: Infinity, retry: false })

  useEffect(() => {
    onUnauthorized(() => {
      setEndReason('expired')
      queryClient.setQueryData(SESSION_KEY, null)
    })
    return () => onUnauthorized(null)
  }, [queryClient])

  const login = useCallback(async (email, password) => {
    const user = await apiLogin(email, password)
    setEndReason(null)
    queryClient.setQueryData(SESSION_KEY, user)
    return user
  }, [queryClient])

  const logout = useCallback(async () => {
    await apiLogout()
    setEndReason('logout')
    queryClient.clear()
    queryClient.setQueryData(SESSION_KEY, null)
  }, [queryClient])

  const value = useMemo(() => ({
    user: query.data ?? null,
    status: query.isPending ? 'loading' : query.isError ? 'error' : 'ready',
    error: query.error,
    retry: query.refetch,
    endReason,
    login,
    logout,
  }), [query.data, query.isPending, query.isError, query.error, query.refetch, endReason, login, logout])

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession() {
  const value = useContext(SessionContext)
  if (!value) throw new Error('useSession must be used inside SessionProvider')
  return value
}
