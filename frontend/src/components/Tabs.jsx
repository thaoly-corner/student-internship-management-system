import { Link, useLocation } from 'react-router'
import styles from './Tabs.module.css'

/** True when the item's path and query both match the current location (NavLink ignores the query). */
export function isTabActive(to, location) {
  const target = new URL(to, 'http://sims.local')
  if (target.pathname !== location.pathname) return false
  const wanted = new URLSearchParams(target.search)
  const current = new URLSearchParams(location.search)
  const keys = new Set([...wanted.keys(), ...current.keys()])
  return [...keys].every((key) => (wanted.get(key) ?? '') === (current.get(key) ?? ''))
}

/**
 * Underline tabs whose views are routes or query strings, so each view has its own URL (COMPONENT-INVENTORY §2).
 * Being links, they use aria-current rather than role="tab". Exactly one item is current: path and query match.
 * @param {{ label: string, items: { to: string, label: string, count?: number }[] }} props
 */
export function Tabs({ label, items }) {
  const location = useLocation()
  return (
    <nav aria-label={label} className={styles.tabs}>
      <ul className={styles.list}>
        {items.map((item) => {
          const active = isTabActive(item.to, location)
          return (
            <li key={item.to}>
              <Link to={item.to} aria-current={active ? 'page' : undefined} className={`${styles.tab} ${active ? styles.active : ''}`}>
                {item.label}
                {item.count !== undefined && <span className={`${styles.count} num`}>{item.count}</span>}
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
