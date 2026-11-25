import { Link } from 'react-router'
import { useInDossier } from './Dossier.jsx'
import styles from './Breadcrumb.module.css'

/** Parent links in muted text, then the current item, which matches the h1 (COMPONENT-INVENTORY §2). */
export function Breadcrumb({ items, current }) {
  // A dossier tab (DEC-16) shows the dossier's own breadcrumb once, above the tabs.
  if (useInDossier()) return null
  return (
    <nav aria-label="Đường dẫn" className={styles.crumb}>
      <ol className={styles.list}>
        {items.map((item) => (
          <li key={item.to}><Link to={item.to}>{item.label}</Link></li>
        ))}
        <li aria-current="page">{current}</li>
      </ol>
    </nav>
  )
}
