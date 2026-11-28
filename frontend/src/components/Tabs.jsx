import { Link, useLocation } from 'react-router'
import styles from './Tabs.module.css'

/**
 * True when the item's path and query both match the current location (NavLink ignores the query). With `prefix`,
 * the item also stays current on the pages below its path (a list and its form, for example).
 */
export function isTabActive(to, location, prefix = false) {
  const target = new URL(to, 'http://sims.local')
  if (prefix && location.pathname.startsWith(`${target.pathname}/`)) return true
  if (target.pathname !== location.pathname) return false
  const wanted = new URLSearchParams(target.search)
  const current = new URLSearchParams(location.search)
  const keys = new Set([...wanted.keys(), ...current.keys()])
  return [...keys].every((key) => (wanted.get(key) ?? '') === (current.get(key) ?? ''))
}

/**
 * Underline tabs whose views are routes or query strings, so each view has its own URL (COMPONENT-INVENTORY §2).
 * Being links, they use aria-current rather than role="tab". Exactly one item is current: path and query match.
 * @param {{ label: string, items: { to: string, label: string, count?: number, prefix?: boolean }[] }} props
 */
export function Tabs({ label, items }) {
  const location = useLocation()
  return (
    <nav aria-label={label} className={styles.tabs}>
      <ul className={styles.list}>
        {items.map((item) => {
          const active = isTabActive(item.to, location, item.prefix)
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
