import { useState } from 'react'
import { NavLink, Outlet } from 'react-router'
import { LogOut } from 'lucide-react'
import { useSession } from './session.jsx'
import { ROLE_NAV } from './roles.js'
import { BrandMark } from './BrandMark.jsx'
import { Notice } from '../components/Notice.jsx'
import { vi } from '../strings/vi.js'
import styles from './AppShell.module.css'

/** Frame card stock, 232px sidebar, one white sheet inset 8px (DESIGN.md Layout). */
export function AppShell({ children }) {
  const { user, logout } = useSession()
  const [loggingOut, setLoggingOut] = useState(false)
  const [logoutError, setLogoutError] = useState(false)

  async function handleLogout() {
    setLoggingOut(true)
    setLogoutError(false)
    try {
      await logout() // the session guard then shows the login page with "Bạn đã đăng xuất."
    } catch {
      setLogoutError(true)
      setLoggingOut(false)
    }
  }

  const items = ROLE_NAV[user.role] || []

  return (
    <div className={styles.frame}>
      <a className={styles.skip} href="#noi-dung">{vi.nav.skipToContent}</a>
      <aside className={styles.sidebar}>
        <div className={styles.brand}>
          <BrandMark />
          <div>
            <span className={styles.brandName}>{vi.product.name}</span>
            <span className={styles.brandTag}>{vi.product.tagline}</span>
          </div>
        </div>
        <nav aria-label={vi.nav.label}>
          <ul className={styles.nav}>
            {items.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink to={to} end={end} className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{label}</span>
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className={styles.user}>
          <p className={styles.userName}>{user.fullName}</p>
          <p className={styles.userRole}>{vi.roles[user.role]}</p>
          <button type="button" className={styles.logout} onClick={handleLogout} disabled={loggingOut} aria-busy={loggingOut || undefined}>
            <LogOut size={14} strokeWidth={1.5} aria-hidden="true" />
            {loggingOut ? vi.nav.loggingOut : vi.nav.logout}
          </button>
        </div>
      </aside>
      <main id="noi-dung" className={styles.sheet} tabIndex={-1}>
        {logoutError && <div className={styles.sheetNotice}><Notice tone="error">{vi.errors.logoutFailed}</Notice></div>}
        {children ?? <Outlet />}
      </main>
    </div>
  )
}
