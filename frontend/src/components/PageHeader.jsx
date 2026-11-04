import styles from './PageHeader.module.css'

/** The one h1 per screen, an optional muted subline about the data, and actions on the right. */
export function PageHeader({ title, subline, actions }) {
  return (
    <header className={styles.header}>
      <div>
        <h1 className={styles.title}>{title}</h1>
        {subline && <p className={styles.subline}>{subline}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}
