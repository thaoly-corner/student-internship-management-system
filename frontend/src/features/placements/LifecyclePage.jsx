import { Link, Navigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { ApiError } from '../../api/http.js'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { getPlacement, getResult, getResultEvaluations, getTrace, myResultPlacements } from '../../api/placements.js'
import { useSession } from '../../app/session.jsx'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { LogDisclosure } from '../../components/LogDisclosure.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { formatDateTime, formatScore } from '../../lib/format.js'
import { CompletionSummary } from './CompletionSummary.jsx'
import { DossierCover } from './DossierCover.jsx'
import { actionLabel } from './actionLabels.js'
import styles from './placements.module.css'

const NOT_YET = 'Tổng hợp kết quả hiển thị khi thực tập hoàn thành.'

const TITLE = 'Truy vết quá trình thực tập'

/**
 * X-03 for the Student's own placements, also earlier or cancelled ones (linked from Kết quả): the cover, the
 * "Tiến trình thực tập" panel (FR-64, FR-62; DEC-17) and the folded log, plus the result once Completed (FR-63).
 * Every other role reads the same panel on the Tổng quan of its dossier, so they are redirected there.
 */
export function LifecyclePage() {
  const { id } = useParams()
  const { user } = useSession()
  const placement = useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id), retry: false })
  const p = placement.data
  // FR-04: a placement outside the caller's scope (404) shows X-02, not an empty dossier.
  const denied = placement.error instanceof ApiError && [403, 404].includes(placement.error.status) ? placement.error : null
  if (denied) return <ErrorPage code={String(denied.status)} />
  if (user.role !== 'STUDENT') return <Navigate to={dossierPath(user.role, id)} replace />
  return <div className={styles.page}>
    <Breadcrumb items={[{ to: '/sv/ket-qua', label: 'Kết quả thực tập' }]} current={TITLE} />
    <PageHeader title={TITLE} subline={p?.code} />
    {placement.isPending && <div aria-busy="true"><Skeleton width="80%" /></div>}
    {p && <DossierCover placement={p} />}
    {p && <CompletionSummary placement={p} />}
    {p?.status === 'COMPLETED' && <ResultSummary placementId={p.id} status={p.status} />}
    {p && <TraceLog placementId={p.id} />}
  </div>
}

/** The Tổng quan of each role's dossier for one placement (DEC-16, DEC-17). */
export function dossierPath(role, id) {
  return { COORDINATOR: `/dpv/thuc-tap/${id}`, LECTURER: `/gv/thuc-tap/${id}`, COMPANY: `/dn/thuc-tap/${id}`,
    STUDENT: `/thuc-tap/${id}/truy-vet` }[role]
}

/**
 * The role-scoped activity log of X-03 (FR-64): one line per event, oldest first. Folded by default (the progress
 * panel already summarises the placement); the user opens it for the detail.
 */
export function TraceLog({ placementId }) {
  const query = useQuery({ queryKey: ['placements', 'trace', String(placementId)], queryFn: () => getTrace(placementId), retry: false })
  return <LogDisclosure title="Nhật ký thực tập" count={query.data?.length} unit="sự kiện">
    {query.isPending && <div aria-busy="true"><Skeleton width="80%" /></div>}
    {query.isError && <BlockError message={query.error?.message || 'Không tải được lịch sử thực tập.'} onRetry={() => query.refetch()} />}
    {query.data?.length === 0 && <EmptyState>Chưa có lịch sử thực tập.</EmptyState>}
    {!!query.data?.length && <ol className={styles.history} aria-label="Dòng thời gian thực tập">{query.data.map((event) => <li key={event.id}>
      <strong>{actionLabel(event.action)}</strong>
      <span className={styles.meta}>{event.actor && <>{event.actor} · </>}<time dateTime={event.at}>{formatDateTime(event.at)}</time></span>
    </li>)}</ol>}
  </LogDisclosure>
}

/** FR-63 ScoreSummary: both means and the overall result, one decimal with a decimal comma (PA-05 as confirmed 2026-11-23). */
export function ScoreSummary({ result }) {
  return <>
    <table className={styles.scoreTable}>
      <caption className="visually-hidden">Tổng hợp kết quả thực tập</caption>
      <tbody>
        <tr><th scope="row">Điểm doanh nghiệp (trung bình)</th><td className={`${styles.score} num`}>{formatScore(result.companyMean)}</td></tr>
        <tr><th scope="row">Điểm giảng viên (trung bình)</th><td className={`${styles.score} num`}>{formatScore(result.lecturerMean)}</td></tr>
        <tr className={styles.total}><th scope="row">Kết quả tổng hợp</th><td className={`${styles.score} num`}>{formatScore(result.overall)}</td></tr>
      </tbody>
    </table>
    <p className={styles.meta}>Kết quả tổng hợp = 50% điểm doanh nghiệp + 50% điểm giảng viên, làm tròn đến một chữ số thập phân.</p>
    <p className={styles.meta}>Kết quả chỉ mang tính tham khảo, không quyết định việc hoàn thành thực tập.</p>
  </>
}

/** The result panel of X-03, S-06 and S-09. Before Completed it shows no scores and makes no request (PA-13). */
export function ResultSummary({ placementId, status }) {
  const completed = status === 'COMPLETED'
  const query = useQuery({ queryKey: ['placements', 'result', placementId], queryFn: () => getResult(placementId), enabled: completed })
  return <section className={styles.panel} aria-labelledby={`ket-qua-${placementId}`}>
    <h2 id={`ket-qua-${placementId}`} className={styles.panelTitle}>Tổng hợp kết quả</h2>
    {!completed && <p className={styles.meta}>{NOT_YET}</p>}
    {completed && query.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
    {completed && query.isError && <BlockError message={query.error?.message || 'Không tải được kết quả thực tập.'} onRetry={() => query.refetch()} />}
    {query.data && <ScoreSummary result={query.data} />}
  </section>
}

/** "Xem truy vết" (X-03). In a table, pass the student's name so each row's link has its own accessible name. */
export function LifecycleLink({ id, name }) {
  return <Link to={`/thuc-tap/${id}/truy-vet`} aria-label={name ? `Xem truy vết ${name}` : undefined}>Xem truy vết</Link>
}

/** The earlier X-03 address /thuc-tap/:id/lich-su keeps working. */
export function LegacyTraceRedirect() {
  const { id } = useParams()
  const { user } = useSession()
  return <Navigate to={dossierPath(user.role, id)} replace />
}

const EVALUATION_TITLE = { COMPANY: 'Đánh giá của doanh nghiệp', LECTURER: 'Đánh giá của giảng viên' }

/** FR-57: one submitted evaluation with its criteria, scores, comments and submission date. */
function EvaluationResult({ evaluation }) {
  const headingId = `danh-gia-${evaluation.type}`
  return <section className={styles.panel} aria-labelledby={headingId}>
    <h3 id={headingId} className={styles.panelTitle}>{EVALUATION_TITLE[evaluation.type]}</h3>
    <p className={styles.meta}>Nộp lúc <span className="num">{formatDateTime(evaluation.submittedAt)}</span></p>
    <table className={styles.scoreTable}>
      <caption className="visually-hidden">Điểm theo tiêu chí, {EVALUATION_TITLE[evaluation.type].toLowerCase()}</caption>
      <thead><tr><th scope="col">Tiêu chí</th><th scope="col" className={styles.score}>Điểm</th></tr></thead>
      <tbody>{evaluation.criteria.map((c) => <tr key={c.code}>
        <th scope="row"><span className={styles.titleCell}>{c.label}{c.comment && <span className={styles.sub}>{c.comment}</span>}</span></th>
        <td className={`${styles.score} num`}>{formatScore(c.score)}</td>
      </tr>)}</tbody>
    </table>
    <p><strong>Nhận xét:</strong> {evaluation.comments || 'Không có nhận xét'}</p>
  </section>
}

function PlacementResult({ placement }) {
  const completed = placement.status === 'COMPLETED'
  const evaluations = useQuery({ queryKey: ['placements', 'result-evaluations', placement.id], queryFn: () => getResultEvaluations(placement.id), enabled: completed })
  return <section className={styles.main} aria-labelledby={`thuc-tap-${placement.id}`}>
    <div className={styles.inlineActions}>
      <h2 id={`thuc-tap-${placement.id}`} className={styles.panelTitle}>Thực tập {placement.code}</h2>
      {placement.termOpen && <LifecycleLink id={placement.id} />}
    </div>
    {!completed && <p className={styles.meta}>Kết quả hiển thị sau khi thực tập hoàn thành.</p>}
    {completed && evaluations.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
    {completed && evaluations.isError && <BlockError message={evaluations.error?.message || 'Không tải được đánh giá.'} onRetry={() => evaluations.refetch()} />}
    {evaluations.data && <div className={styles.pair}>{evaluations.data.map((e) => <EvaluationResult key={e.type} evaluation={e} />)}</div>}
    {completed && <ResultSummary placementId={placement.id} status={placement.status} />}
  </section>
}

/** S-09 (Should, FR-57): per own placement, both evaluations and the result summary after Completed only. */
export function StudentResultsPage() {
  const query = useQuery({ queryKey: ['placements', 'student-results'], queryFn: myResultPlacements })
  return <div className={styles.page}>
    <PageHeader title="Kết quả thực tập" />
    {query.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
    {query.isError && <BlockError message={query.error?.message || 'Không tải được danh sách thực tập.'} onRetry={() => query.refetch()} />}
    {query.data?.length === 0 && <EmptyState>Chưa có hồ sơ thực tập.</EmptyState>}
    {query.data?.map((placement) => <PlacementResult key={placement.id} placement={placement} />)}
  </div>
}
