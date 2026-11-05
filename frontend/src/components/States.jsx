import { CircleAlert } from 'lucide-react'
import { Button } from './Button.jsx'
import { vi } from '../strings/vi.js'
import styles from './States.module.css'

/**
 * Loading placeholder: a flat grey bar at the value's real size, no shimmer, no layout shift
 * (COMPONENT-INVENTORY §7). Wrap the block in aria-busy; the bar itself is hidden from assistive tech.
 */
export function Skeleton({ width = '100%', height = 14 }) {
  return <span className={styles.skeleton} style={{ width, height }} aria-hidden="true" />
}

/** An empty block keeps its frame: one sentence, then the next action if there is one. */
export function EmptyState({ children, action }) {
  return (
    <div className={styles.empty}>
      <p>{children}</p>
      {action}
    </div>
  )
}

/** A failure inside the block that failed, never a full-screen banner. Says what failed and offers a retry. */
export function BlockError({ message, lastUpdated, onRetry }) {
  return (
    <div className={styles.error} role="alert">
      <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className={styles.errorIcon} />
      <p className={styles.errorText}>
        {message}
        {lastUpdated && <span className={styles.errorMeta}> Lần cập nhật gần nhất {lastUpdated}.</span>}
      </p>
      {onRetry && <Button variant="tertiary" onClick={onRetry}>{vi.common.retry}</Button>}
    </div>
  )
}

/** Muted line above a locked form or record: "Đã nộp lúc … · chỉ xem". */
export function ReadOnlyBanner({ children }) {
  return <p className={styles.readOnly}>{children}</p>
}
