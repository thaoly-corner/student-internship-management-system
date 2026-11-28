import styles from './LogDisclosure.module.css'

/**
 * A history list folded by default: the summary line names the log and how many entries it holds, and the user
 * opens it when they want the detail. Native <details>/<summary>, so the keyboard (Enter, Space) and screen readers
 * get the expanded/collapsed state without extra code.
 * @param {{ title: string, count?: number, unit?: string, children: React.ReactNode }} props
 */
export function LogDisclosure({ title, count, unit = 'mục', children }) {
  return (
    <details className={styles.log}>
      <summary className={styles.summary}>
        <span className={styles.title}>{title}</span>
        {count !== undefined && <span className={`${styles.count} num`}>{count} {unit}</span>}
      </summary>
      <div className={styles.body}>{children}</div>
    </details>
  )
}
