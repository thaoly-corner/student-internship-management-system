import { Button } from './Button.jsx'
import styles from './FilterBar.module.css'

/**
 * One row of filters over the list they scope (COMPONENT-INVENTORY §4): controls on the left, "Xóa bộ lọc"
 * when anything is set, and the result count on the right, announced politely when it changes.
 * Filters belong in the URL query; the parent owns that state.
 * @param {{ children: import('react').ReactNode, countLabel?: string, canReset?: boolean, onReset?: () => void }} props
 */
export function FilterBar({ children, countLabel, canReset = false, onReset }) {
  return (
    <div className={styles.bar} role="search">
      <div className={styles.controls}>
        {children}
        {canReset && <Button variant="tertiary" onClick={onReset}>Xóa bộ lọc</Button>}
      </div>
      {countLabel !== undefined && <p className={`${styles.count} num`} aria-live="polite">{countLabel}</p>}
    </div>
  )
}
