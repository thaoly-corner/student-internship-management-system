import { createContext, useContext } from 'react'
import { Breadcrumb } from './Breadcrumb.jsx'
import { Tabs } from './Tabs.jsx'
import styles from './Dossier.module.css'

/**
 * One placement, one page (DEC-16): a dossier shell owns the h1, the breadcrumb and the tab row, and each tab is its
 * own route rendered inside it. Pages that also exist on their own read this context: inside a dossier their
 * PageHeader becomes a section heading (h2) and their Breadcrumb is dropped, so the page keeps exactly one h1.
 */
const DossierContext = createContext(false)

export function useInDossier() {
  return useContext(DossierContext)
}

/**
 * @param {{ title: string, subline?: React.ReactNode, breadcrumb?: { items: { to: string, label: string }[] },
 *   tabsLabel: string, tabs: { to: string, label: string, prefix?: boolean }[], children: React.ReactNode }} props
 */
export function DossierShell({ title, subline, breadcrumb, tabsLabel, tabs, children }) {
  return (
    <div className={styles.dossier}>
      {breadcrumb && <Breadcrumb items={breadcrumb.items} current={title} />}
      <header className={styles.header}>
        <h1 className={styles.title}>{title}</h1>
        {subline && <p className={styles.subline}>{subline}</p>}
      </header>
      <Tabs label={tabsLabel} items={tabs} />
      <DossierContext.Provider value={true}>
        <div className={styles.body}>{children}</div>
      </DossierContext.Provider>
    </div>
  )
}
