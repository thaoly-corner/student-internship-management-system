import { useEffect, useRef } from 'react'
import { Link, useParams } from 'react-router'
import { useSession } from '../../app/session.jsx'
import { ROLE_HOME } from '../../app/roles.js'
import { vi } from '../../strings/vi.js'
import styles from './ErrorPage.module.css'

const KNOWN = new Set(['401', '403', '404', '500'])

/**
 * X-02 Không có quyền truy cập / Lỗi (FR-04). One h1, one sentence, one way out. It never says whether a
 * forbidden record exists.
 */
export function ErrorPage({ code: fixedCode }) {
  const params = useParams()
  const code = KNOWN.has(fixedCode || params.code) ? (fixedCode || params.code) : '404'
  const { user } = useSession()
  const copy = vi.errors.pages[code]
  const actionRef = useRef(null)

  useEffect(() => { actionRef.current?.focus() }, [code])

  let action
  if (code === '401') {
    action = <Link ref={actionRef} className={styles.action} to="/dang-nhap?ly-do=het-han">{copy.action}</Link>
  } else if (code === '500') {
    action = <button ref={actionRef} type="button" className={styles.action} onClick={() => window.location.reload()}>{copy.action}</button>
  } else {
    action = <Link ref={actionRef} className={styles.action} to={user ? ROLE_HOME[user.role] : '/dang-nhap'}>{user ? copy.action : vi.login.title}</Link>
  }

  return (
    <section className={user ? styles.inShell : styles.standalone} aria-labelledby="loi-tieu-de">
      <div className={styles.panel}>
        <h1 id="loi-tieu-de" className={styles.title}>{copy.title}</h1>
        <p className={styles.body}>{copy.body}</p>
        {action}
      </div>
    </section>
  )
}
