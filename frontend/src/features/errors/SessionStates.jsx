import { useSession } from '../../app/session.jsx'
import { Button } from '../../components/Button.jsx'
import { Notice } from '../../components/Notice.jsx'
import { vi } from '../../strings/vi.js'
import styles from './SessionStates.module.css'

/** While GET /auth/me is pending: the frame with a quiet bar, no spinner, no layout shift into the shell. */
export function SessionLoading() {
  return (
    <div className={styles.center} aria-busy="true">
      <span className="visually-hidden">Đang tải…</span>
      <div className={styles.bar} />
    </div>
  )
}

/** The server could not be reached when checking the session. */
export function SessionUnavailable() {
  const { retry } = useSession()
  return (
    <div className={styles.center}>
      <div className={styles.panel}>
        <Notice tone="error">{vi.errors.network}</Notice>
        <Button variant="secondary" onClick={() => retry()}>{vi.common.retry}</Button>
      </div>
    </div>
  )
}
