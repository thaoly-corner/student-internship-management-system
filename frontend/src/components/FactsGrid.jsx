import styles from './FactsGrid.module.css'

/**
 * A <dl> of muted 12px labels over 14/500 values (COMPONENT-INVENTORY §3). A missing value prints "—".
 * @param {{ items: { label: string, value: import('react').ReactNode, numeric?: boolean, wide?: boolean }[],
 *           columns?: number }} props
 */
export function FactsGrid({ items, columns = 3 }) {
  return (
    <dl className={styles.grid} style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
      {items.map((item) => (
        <div key={item.label} className={item.wide ? styles.wide : undefined}>
          <dt className={styles.label}>{item.label}</dt>
          <dd className={`${styles.value} ${item.numeric ? 'num' : ''}`}>{item.value ?? '—'}</dd>
        </div>
      ))}
    </dl>
  )
}
