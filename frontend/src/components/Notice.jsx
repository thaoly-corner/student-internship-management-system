import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import styles from './Notice.module.css'

const ICONS = { success: CircleCheck, info: Info, warning: TriangleAlert, error: CircleAlert }

/**
 * A sheet-width message (COMPONENT-INVENTORY §7). No toasts: it stays until dismissed or the user moves on.
 * Errors are announced assertively; everything else politely.
 * @param {{ tone?: 'success'|'info'|'warning'|'error', children: import('react').ReactNode }} props
 */
export function Notice({ tone = 'info', children }) {
  const Icon = ICONS[tone]
  return (
    <div className={`${styles.notice} ${styles[tone]}`} role={tone === 'error' ? 'alert' : 'status'}>
      <Icon className={styles.icon} size={16} strokeWidth={1.75} aria-hidden="true" />
      <div className={styles.body}>{children}</div>
    </div>
  )
}
