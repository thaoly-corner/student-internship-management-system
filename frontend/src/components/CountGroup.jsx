import { Link } from 'react-router'
import { BlockError, Skeleton } from './States.jsx'
import styles from './CountGroup.module.css'

/**
 * One panel split by dividers into 2–5 cells: label over figure, each cell a link to its filtered list
 * (COMPONENT-INVENTORY §4; DEC-07). Counts only, never charts. Real zeros print "0".
 * @param {{ title: string, cells: { label: string, value?: number, to: string, noun: string }[],
 *           loading?: boolean, error?: string, onRetry?: () => void }} props
 */
export function CountGroup({ title, cells, loading = false, error, onRetry }) {
  const headingId = `cg-${title.replace(/\s+/g, '-')}`
  return (
    <section className={styles.panel} aria-labelledby={headingId} aria-busy={loading || undefined}
      // A narrow block does not span the canvas: one or two cells size to their content (Taste app rules §4.2).
      style={cells.length <= 2 ? { maxWidth: `${cells.length * 280}px` } : undefined}>
      <h2 id={headingId} className={styles.title}>{title}</h2>
      {error ? <BlockError message={error} onRetry={onRetry} /> : (
        <ul className={styles.cells} style={{ gridTemplateColumns: `repeat(${cells.length}, minmax(0, 1fr))` }}>
          {cells.map((cell) => (
            <li key={cell.label} className={styles.cell}>
              {/* The accessible name starts with the visible text ("Chờ duyệt 2") so speech users can say what they
                  see; the noun is added for screen readers only ("Chờ duyệt 2 tin"). */}
              <Link to={cell.to} className={styles.link}>
                <span className={styles.label}>{cell.label}</span>{' '}
                {loading ? <Skeleton width={40} height={28} /> : (
                  <span className={`${styles.figure} num`}>
                    {cell.value ?? 0}{' '}<span className="visually-hidden">{cell.noun}</span>
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
