import { formatDateTime } from '../../lib/format.js'
import { EmptyState } from '../../components/States.jsx'
import styles from './placements.module.css'

const ACTIONS = { PLACEMENT_STARTED: 'Bắt đầu thực tập', PLACEMENT_COMPLETED: 'Hoàn tất thực tập', PLACEMENT_END_DATE_CHANGED: 'Điều chỉnh ngày kết thúc', PLACEMENT_PERIOD_OVERRIDE_CHANGED: 'Thay đổi quyết định kết thúc kỳ', PLACEMENT_CREATED: 'Tạo hồ sơ thực tập', LECTURER_ASSIGNED: 'Phân công giảng viên', PLACEMENT_CANCELLED: 'Hủy thực tập' }
export function AuditList({ items }) {
  if (!items.length) return <EmptyState>Chưa có lịch sử thao tác.</EmptyState>
  return <ol className={styles.history} aria-label="Lịch sử thao tác">
    {items.map((item) => <li key={item.id}>
      <strong>{ACTIONS[item.action] ?? 'Cập nhật hồ sơ thực tập'}</strong>
      <span className={styles.meta}>{item.actor} · <time className="num" dateTime={item.at}>{formatDateTime(item.at)}</time></span>
      {item.reason && <p className={styles.reason}>Lý do: {item.reason}</p>}
    </li>)}
  </ol>
}
