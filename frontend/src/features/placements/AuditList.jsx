import { formatDateTime } from '../../lib/format.js'
import { EmptyState } from '../../components/States.jsx'
import { actionLabel } from './actionLabels.js'
import styles from './placements.module.css'

export function AuditList({ items }) {
  if (!items.length) return <EmptyState>Chưa có lịch sử thao tác.</EmptyState>
  return <ol className={styles.history} aria-label="Lịch sử thao tác">
    {items.map((item) => <li key={item.id}>
      <strong>{actionLabel(item.action)}</strong>
      <span className={styles.meta}>{item.actor} · <time className="num" dateTime={item.at}>{formatDateTime(item.at)}</time></span>
      {item.reason && <p className={styles.reason}>Lý do: {item.reason}</p>}
    </li>)}
  </ol>
}
