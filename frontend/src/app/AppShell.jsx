import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { postingCounts } from '../api/postings.js'
import { applicationCounts } from '../api/applications.js'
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
  const wants = (key) => items.some((item) => item.count === key)
  const postings = useQuery({ queryKey: ['postings', 'counts'], queryFn: postingCounts, enabled: wants('pendingPostings') })
  const applications = useQuery({ queryKey: ['applications', 'counts', ''], queryFn: () => applicationCounts(), enabled: wants('pendingApplications') })
  const navCount = (key) => ({ pendingPostings: postings.data?.PENDING, pendingApplications: applications.data?.PENDING }[key])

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
            {items.map(({ to, label, icon: Icon, end, count, countNoun }) => {
              const value = count ? navCount(count) : undefined
              return (
                <li key={to}>
                  <NavLink to={to} end={end} className={({ isActive }) => `${styles.item} ${isActive ? styles.active : ''}`}>
                    <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                    <span className={styles.label}>{label}</span>
                    {value > 0 && (
                      <span className={`${styles.count} num`}>
                        <span aria-hidden="true">{value}</span>
                        <span className="visually-hidden">, {value} {countNoun}</span>
                      </span>
                    )}
                  </NavLink>
                </li>
              )
            })}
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
