import { useInDossier } from './Dossier.jsx'
import dossier from './Dossier.module.css'
import styles from './PageHeader.module.css'

/**
 * The one h1 per screen, an optional muted subline about the data, and actions on the right.
 * Inside a dossier tab (DEC-16) the dossier owns the h1, so the same header renders as the tab's h2.
 */
export function PageHeader({ title, subline, actions }) {
  const inDossier = useInDossier()
  const Heading = inDossier ? 'h2' : 'h1'
  return (
    <header className={inDossier ? dossier.sectionHeader : styles.header}>
      <div>
        <Heading className={inDossier ? dossier.sectionTitle : styles.title}>{title}</Heading>
        {subline && <p className={styles.subline}>{subline}</p>}
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </header>
  )
}
