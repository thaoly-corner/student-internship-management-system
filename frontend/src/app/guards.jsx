import { Navigate, Outlet, useLocation } from 'react-router'
import { useSession } from './session.jsx'
import { ROLE_HOME } from './roles.js'
import { AppShell } from './AppShell.jsx'
import { ErrorPage } from '../features/errors/ErrorPage.jsx'
import { SessionLoading, SessionUnavailable } from '../features/errors/SessionStates.jsx'

/**
 * Route guards (ARCHITECTURE.md 7.2). They decide only what to render; the server refuses every call
 * outside the role and scope regardless of what the browser shows (FR-03).
 */
export function RequireSession() {
  const { user, status, endReason } = useSession()
  const location = useLocation()

  if (status === 'loading') return <SessionLoading />
  if (status === 'error') return <SessionUnavailable />
  if (!user) {
    if (endReason === 'logout') return <Navigate to="/dang-nhap?ly-do=dang-xuat" replace />
    const from = location.pathname + location.search
    const reason = endReason === 'expired' ? '&ly-do=het-han' : ''
    return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(from)}${reason}`} replace />
  }
  return <Outlet />
}

/**
 * A signed-in user on another role's section sees X-02 (403) inside their own shell, with the URL kept.
 * `roles` is for a shared screen such as X-04 (Lecturer and Coordinator).
 */
export function RequireRole({ role, roles }) {
  const { user } = useSession()
  const allowed = roles ?? [role]
  if (!allowed.includes(user.role)) {
    return <AppShell><ErrorPage code="403" /></AppShell>
  }
  return <AppShell />
}

/** "/" goes to the role's home, or to the login page when there is no session. */
export function RootRedirect() {
  const { user, status } = useSession()
  if (status === 'loading') return <SessionLoading />
  if (status === 'error') return <SessionUnavailable />
  return <Navigate to={user ? ROLE_HOME[user.role] : '/dang-nhap'} replace />
}

/** Shared screens (X-02) render inside the shell when a session exists, standalone otherwise. */
export function SharedShell() {
  const { user, status } = useSession()
  if (status === 'loading') return <SessionLoading />
  return user ? <AppShell /> : <Outlet />
}
