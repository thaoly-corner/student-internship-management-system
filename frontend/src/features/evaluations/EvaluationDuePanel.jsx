import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listPlacements } from '../../api/placements.js'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { formatDate } from '../../lib/format.js'
import styles from '../home/home.module.css'

/**
 * C-01 / L-01 "Đánh giá cần nộp" (DEC-07, Should panel): up to 5 of the caller's placements that are neither Completed
 * nor Cancelled and have no Submitted evaluation of the caller's own type; a Draft still counts as due (FR-55).
 * The server picks the evaluation type from the role, so the page cannot ask for the other party's evaluations.
 */
export function EvaluationDuePanel({ role }) {
  const base = role === 'COMPANY' ? '/dn' : '/gv'
  const query = useQuery({ queryKey: ['placements', 'evaluation-due', role], queryFn: () => listPlacements({ evaluationDue: true, size: 5 }) })
  return (
    <section className={styles.panel} aria-labelledby="danh-gia-can-nop">
      <div className={styles.panelHead}>
        <h2 id="danh-gia-can-nop" className={styles.panelTitle}>Đánh giá cần nộp</h2>
        {query.data?.total > 0 && <span className={`${styles.meta} num`}>{query.data.total} thực tập</span>}
      </div>
      {query.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
      {query.isError && <BlockError message="Không tải được danh sách đánh giá cần nộp." onRetry={() => query.refetch()} />}
      {query.data && query.data.items.length === 0 && <EmptyState>Không có đánh giá nào cần nộp.</EmptyState>}
      {query.data && query.data.items.length > 0 && (
        <ul className={styles.rows}>
          {query.data.items.map((p) => (
            <li key={p.id} className={styles.row}>
              <span className={styles.rowMain}>
                <span>{p.student.fullName} <span className={`${styles.meta} num`}>· {p.student.studentCode ?? '—'}</span></span>
                <span className={styles.meta}>
                  {role === 'COMPANY' ? p.posting.name : `${p.company.name} · ${p.posting.name}`} · kết thúc dự kiến <span className="num">{formatDate(p.plannedEndDate)}</span>
                </span>
              </span>
              <Link to={`${base}/thuc-tap/${p.id}/danh-gia`} aria-label={`Đánh giá ${p.student.fullName}`}>Đánh giá</Link>
            </li>
          ))}
        </ul>
      )}
      {query.data?.total > query.data?.items.length && (
        <p className={styles.meta}>
          Còn <span className="num">{query.data.total - query.data.items.length}</span> thực tập khác cần đánh giá, xem tại{' '}
          <Link to={`${base}/sinh-vien`}>{role === 'COMPANY' ? 'Sinh viên thực tập' : 'Sinh viên hướng dẫn'}</Link>.
        </p>
      )}
    </section>
  )
}
