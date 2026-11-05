import { Link } from 'react-router'
import styles from './Button.module.css'

/**
 * DESIGN.md Buttons. One primary per view. A busy button keeps its width and names what it is doing.
 * A disabled button must say why (pass `reasonId` pointing at the visible reason text).
 * @param {{ variant?: 'primary'|'secondary'|'tertiary'|'danger', busy?: boolean, busyLabel?: string,
 *           reasonId?: string, block?: boolean } & import('react').ButtonHTMLAttributes<HTMLButtonElement>} props
 */
export function Button({ variant = 'secondary', busy = false, busyLabel, reasonId, block = false,
  type = 'button', disabled, children, className = '', ...rest }) {
  return (
    <button
      type={type}
      className={[styles.button, styles[variant], block ? styles.block : '', className].join(' ')}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-describedby={reasonId}
      {...rest}
    >
      {busy && busyLabel ? busyLabel : children}
    </button>
  )
}

/** A navigation that looks like a button (for example the page's primary "Tạo tin thực tập"). It is a real link. */
export function ButtonLink({ to, variant = 'secondary', children, className = '', ...rest }) {
  return (
    <Link to={to} className={[styles.button, styles[variant], styles.link, className].join(' ')} {...rest}>
      {children}
    </Link>
  )
}
