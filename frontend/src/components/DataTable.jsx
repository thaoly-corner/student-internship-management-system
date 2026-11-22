import { ArrowDown, ArrowUp } from 'lucide-react'
import { Skeleton, BlockError } from './States.jsx'
import { Button } from './Button.jsx'
import styles from './DataTable.module.css'

/**
 * A list on the sheet (COMPONENT-INVENTORY §4): 12px muted sentence-case headers, row rules, the identity
 * column widest, numbers right-aligned in tabular figures, one sort glyph on the active column only.
 * States: loading (skeleton rows at their real pitch), error (inside the table), empty, filtered-to-empty.
 *
 * @typedef {{ key: string, header: string, render?: (row: any) => import('react').ReactNode,
 *             align?: 'start'|'end', numeric?: boolean, sortable?: boolean, width?: string }} Column
 * @param {{ caption: string, columns: Column[], rows?: any[], rowKey: (row: any) => string|number,
 *           loading?: boolean, error?: string, onRetry?: () => void, emptyMessage: string, emptyAction?: any,
 *           filtered?: boolean, onClearFilters?: () => void, sort?: { key: string, dir: 'asc'|'desc' },
 *           onSort?: (key: string) => void, skeletonRows?: number }} props
 */
export function DataTable({
  caption, columns, rows = [], rowKey, loading = false, error, onRetry, emptyMessage, emptyAction,
  filtered = false, onClearFilters, sort, onSort, skeletonRows = 5, emptyAlign = 'start',
}) {
  const sortState = (column) => {
    if (!column.sortable || sort?.key !== column.key) return column.sortable ? 'none' : undefined
    return sort.dir === 'asc' ? 'ascending' : 'descending'
  }

  return (
    <div className={styles.frame}>
      <table className={styles.table} aria-busy={loading || undefined}>
        <caption className="visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const state = sortState(column)
              const alignEnd = column.align === 'end' || column.numeric
              return (
                <th key={column.key} scope="col" style={column.width ? { width: column.width } : undefined}
                  className={alignEnd ? styles.end : undefined} aria-sort={state}>
                  {column.sortable && onSort ? (
                    <button type="button" className={styles.sort} onClick={() => onSort(column.key)}>
                      {column.header}
                      {state === 'ascending' && <ArrowUp size={12} strokeWidth={2} aria-hidden="true" />}
                      {state === 'descending' && <ArrowDown size={12} strokeWidth={2} aria-hidden="true" />}
                    </button>
                  ) : column.header}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {loading && Array.from({ length: skeletonRows }, (_, index) => (
            <tr key={`skeleton-${index}`} className={styles.row}>
              {columns.map((column) => (
                <td key={column.key} className={column.numeric ? styles.end : undefined}>
                  <Skeleton width={column.numeric ? 48 : '60%'} />
                </td>
              ))}
            </tr>
          ))}

          {!loading && error && (
            <tr><td colSpan={columns.length} className={styles.message}><BlockError message={error} onRetry={onRetry} /></td></tr>
          )}

          {!loading && !error && rows.length === 0 && (
            <tr>
              <td colSpan={columns.length} className={styles.message}>
                <div className={`${styles.empty} ${emptyAlign === 'center' ? styles.emptyCenter : ''}`}>
                  {filtered ? (
                    <>
                      <span>Không có kết quả phù hợp với bộ lọc.</span>
                      {onClearFilters && <Button variant="tertiary" onClick={onClearFilters}>Xóa bộ lọc</Button>}
                    </>
                  ) : (
                    <>
                      <span>{emptyMessage}</span>
                      {emptyAction}
                    </>
                  )}
                </div>
              </td>
            </tr>
          )}

          {!loading && !error && rows.map((row) => (
            <tr key={rowKey(row)} className={styles.row}>
              {columns.map((column) => (
                <td key={column.key} className={[column.numeric ? `${styles.end} num` : '', column.align === 'end' ? styles.end : ''].join(' ')}>
                  {column.render ? column.render(row) : (row[column.key] ?? '—')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
