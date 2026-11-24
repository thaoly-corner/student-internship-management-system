import { Link, Navigate, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { fileUrl } from '../../api/documents.js'
import { ApiError } from '../../api/http.js'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { getPlacement, getResult, getResultEvaluations, getTrace, getTraceSteps, myResultPlacements } from '../../api/placements.js'
import { useSession } from '../../app/session.jsx'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { formatDate, formatDateTime, formatScore } from '../../lib/format.js'
import { CompletionSummary } from './CompletionSummary.jsx'
import { DossierCover } from './DossierCover.jsx'
import styles from './placements.module.css'

const LABELS = { APPLICATION_SUBMITTED: 'Nộp đơn ứng tuyển', APPLICATION_APPROVED: 'Duyệt đơn ứng tuyển', PLACEMENT_CREATED: 'Tạo hồ sơ thực tập', PLACEMENT_STARTED: 'Bắt đầu thực tập', PLACEMENT_COMPLETED: 'Hoàn thành thực tập', PLACEMENT_CANCELLED: 'Hủy thực tập', LECTURER_ASSIGNED: 'Phân công giảng viên', LECTURER_CHANGED: 'Đổi giảng viên', CANCELLATION_REQUESTED: 'Gửi yêu cầu hủy thực tập', CANCELLATION_REQUEST_ACCEPTED: 'Chấp nhận yêu cầu hủy thực tập', CANCELLATION_REQUEST_DECLINED: 'Từ chối yêu cầu hủy thực tập', MILESTONE_COMPLETED: 'Hoàn thành mốc công việc', MILESTONE_ADDED: 'Thêm mốc công việc', MILESTONE_UPDATED: 'Cập nhật mốc công việc', MILESTONE_REMOVED: 'Xóa mốc công việc', PROGRESS_UPDATE_SUBMITTED: 'Nộp báo cáo tiến độ', PROGRESS_UPDATE_EDITED: 'Cập nhật báo cáo tiến độ', PROGRESS_COMMENT_ADDED: 'Nhận xét báo cáo tiến độ', FINAL_REPORT_SUBMITTED: 'Nộp báo cáo cuối kỳ', FINAL_REPORT_RESUBMITTED: 'Nộp lại báo cáo cuối kỳ', EVALUATION_DRAFT_CREATED: 'Tạo đánh giá nháp', EVALUATION_SUBMITTED: 'Nộp đánh giá', EVALUATION_REOPENED: 'Mở lại đánh giá', LECTURER_EVALUATION_DRAFT_VOIDED: 'Hủy bản nháp đánh giá', PLACEMENT_END_DATE_CHANGED: 'Điều chỉnh ngày kết thúc', PLACEMENT_PERIOD_OVERRIDE_CHANGED: 'Cập nhật quyết định thời hạn' }
const NOT_YET = 'Tổng hợp kết quả hiển thị khi thực tập hoàn thành.'

const TITLE = 'Truy vết quá trình thực tập'
const NOT_REACHED = 'Chưa đến bước này'
const EVALUATION_STATE = { SUBMITTED: 'Đã nộp', DRAFT: 'Bản nháp, chưa nộp', NONE: 'Chưa nộp' }

/** One LifecycleTrace step: title, the facts of the step, or the muted "not reached" line. */
function Step({ title, reached, children }) {
  return <li className={reached ? styles.traceStep : `${styles.traceStep} ${styles.traceMuted}`}>
    <span className={styles.traceMarker} aria-hidden="true">{reached ? '●' : '○'}</span>
    <span className={styles.titleCell}>
      <strong>{title}</strong>
      {reached ? children : <span className={styles.meta}>{NOT_REACHED}</span>}
    </span>
  </li>
}

function at(instant) { return <time dateTime={instant} className="num">{formatDateTime(instant)}</time> }

function EvaluationStep({ title, step }) {
  const submitted = step.status === 'SUBMITTED'
  return <Step title={title} reached={step.status !== 'NONE'}>
    <span className={styles.meta}>{EVALUATION_STATE[step.status]}{submitted && <> · {at(step.submittedAt)}</>}</span>
  </Step>
}

/**
 * LifecycleTrace (COMPONENT-INVENTORY, FR-64): Sinh viên → Đơn ứng tuyển → Thực tập đã duyệt → Tiến độ → Báo cáo cuối kỳ
 * → Đánh giá DN → Đánh giá GV → Hoàn thành. The server leaves out the steps a role may not see (Company: the summary
 * steps and its own evaluation). No step shows a score (PA-13). Staff download the current final report here (PA-11).
 */
export function LifecycleTrace({ steps, staff }) {
  const { student, application, approved, progress, report, companyEvaluation, lecturerEvaluation, outcome } = steps
  return <ol className={styles.trace} aria-label="Các bước thực tập">
    {student && <Step title="Sinh viên" reached>
      <span>{student.fullName}</span>
      <span className={styles.meta}><span className="num">{student.studentCode ?? '—'}</span> · {student.className ?? '—'}</span>
    </Step>}
    {application && <Step title="Đơn ứng tuyển" reached={Boolean(application.submittedAt)}>
      <span className={styles.meta}>Nộp {at(application.submittedAt)}</span>
      {application.decidedAt && <span className={styles.meta}>Duyệt {at(application.decidedAt)}{application.decidedBy && <> · {application.decidedBy}</>}</span>}
    </Step>}
    <Step title="Thực tập đã duyệt" reached>
      <span><span className="num">{approved.code}</span> · {approved.company} · {approved.posting}</span>
      <span className={styles.meta}>
        <span className="num">{formatDate(approved.startDate)} – {formatDate(approved.plannedEndDate)}</span> · Giảng viên: {approved.lecturer ?? 'chưa phân công'}
      </span>
      <span className={styles.meta}>Duyệt {at(approved.approvedAt)}{approved.approvedBy && <> · {approved.approvedBy}</>}</span>
    </Step>
    {progress && <Step title="Tiến độ" reached={progress.updates > 0 || progress.milestonesCompleted > 0}>
      <span className={styles.meta}>
        <span className="num">{progress.updates}</span> báo cáo tiến độ · <span className="num">{progress.comments}</span> nhận xét ·{' '}
        <span className="num">{progress.milestonesCompleted}/{progress.milestonesTotal}</span> mốc công việc hoàn thành
      </span>
    </Step>}
    {report && <Step title="Báo cáo cuối kỳ" reached={report.currentVersion != null}>
      <span className={styles.meta}>Phiên bản <span className="num">{report.currentVersion}</span> · nộp {at(report.submittedAt)}</span>
      {staff && report.fileId && <span className={styles.meta}>
        <a href={fileUrl(report.fileId)} download>Tải xuống báo cáo cuối kỳ</a> · {report.fileName}
      </span>}
    </Step>}
    <EvaluationStep title="Đánh giá của doanh nghiệp" step={companyEvaluation} />
    {lecturerEvaluation && <EvaluationStep title="Đánh giá của giảng viên" step={lecturerEvaluation} />}
    {outcome.status === 'CANCELLED'
      ? <Step title="Đã hủy" reached>
        <span className={styles.meta}>{at(outcome.cancelledAt)}{outcome.cancelledBy && <> · {outcome.cancelledBy}</>}</span>
        {outcome.cancellationReason && <span className={styles.meta}>Lý do: {outcome.cancellationReason}</span>}
      </Step>
      : <Step title="Hoàn thành" reached={outcome.status === 'COMPLETED'}>
        <span className={styles.meta}>{at(outcome.completedAt)}</span>
      </Step>}
  </ol>
}

/**
 * X-03 Truy vết quá trình thực tập (FR-64, FR-62, FR-63; PAGE-LAYOUTS): the cover, the four completion conditions, the
 * LifecycleTrace steps and the role-scoped activity log, with the result summary beside them once Completed. Company
 * users get the limited view without the summary (FR-64).
 */
export function LifecyclePage() {
  const { id } = useParams()
  const { user } = useSession()
  const placement = useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id), retry: false })
  const steps = useQuery({ queryKey: ['placements', 'trace-steps', id], queryFn: () => getTraceSteps(id), retry: false })
  const query = useQuery({ queryKey: ['placements', 'trace', id], queryFn: () => getTrace(id), retry: false })
  const p = placement.data
  // FR-04: a placement outside the caller's scope (404) shows X-02, not an empty dossier.
  const denied = [placement, steps].map((q) => q.error).find((e) => e instanceof ApiError && (e.status === 403 || e.status === 404))
  if (denied) return <ErrorPage code={String(denied.status)} />
  return <div className={styles.page}>
    <Breadcrumb items={[]} current={TITLE} />
    <PageHeader title={TITLE} />
    <div className={styles.split}>
      <div className={styles.main}>
        {placement.isPending && <div aria-busy="true"><Skeleton width="80%" /></div>}
        {p && <DossierCover placement={p} />}
        {p && <CompletionSummary placement={p} />}
        <section className={styles.panel} aria-labelledby="cac-buoc">
          <h2 id="cac-buoc" className={styles.panelTitle}>Các bước thực tập</h2>
          {steps.isPending && <div aria-busy="true"><Skeleton width="80%" /></div>}
          {steps.isError && <BlockError message={steps.error?.message || 'Không tải được các bước thực tập.'} onRetry={() => steps.refetch()} />}
          {steps.data && <LifecycleTrace steps={steps.data} staff={['LECTURER', 'COORDINATOR'].includes(user.role)} />}
        </section>
        <section className={styles.panel} aria-labelledby="dong-thoi-gian">
          <h2 id="dong-thoi-gian" className={styles.panelTitle}>Nhật ký thực tập</h2>
          {query.isPending && <div aria-busy="true"><Skeleton width="80%" /></div>}
          {query.isError && <BlockError message={query.error?.message || 'Không tải được lịch sử thực tập.'} onRetry={() => query.refetch()} />}
          {query.data?.length === 0 && <EmptyState>Chưa có lịch sử thực tập.</EmptyState>}
          {!!query.data?.length && <ol className={styles.history} aria-label="Dòng thời gian thực tập">{query.data.map((event) => <li key={event.id}>
            <strong>{LABELS[event.action] ?? 'Cập nhật thực tập'}</strong>
            <span className={styles.meta}>{event.actor && <>{event.actor} · </>}<time dateTime={event.at}>{formatDateTime(event.at)}</time></span>
          </li>)}</ol>}
        </section>
      </div>
      {p && user.role !== 'COMPANY' && <div className={styles.rail}><ResultSummary placementId={p.id} status={p.status} /></div>}
    </div>
  </div>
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

/**
 * The Student's sidebar entry "Truy vết quá trình" (PAGE-LAYOUTS §2): opens X-03 directly when the Student has one
 * placement; with several (for example an earlier term, or a cancelled one, BR2) it lists them to choose from.
 */
export function StudentTracePage() {
  const query = useQuery({ queryKey: ['placements', 'student-results'], queryFn: myResultPlacements })
  if (query.data?.length === 1) return <Navigate to={`/thuc-tap/${query.data[0].id}/truy-vet`} replace />
  return <div className={styles.page}>
    <PageHeader title={TITLE} />
    {query.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
    {query.isError && <BlockError message={query.error?.message || 'Không tải được danh sách thực tập.'} onRetry={() => query.refetch()} />}
    {query.data?.length === 0 && <EmptyState>Chưa có hồ sơ thực tập để truy vết.</EmptyState>}
    {query.data?.length > 1 && <ul className={styles.history} aria-label="Hồ sơ thực tập của tôi">
      {query.data.map((p) => <li key={p.id}><Link to={`/thuc-tap/${p.id}/truy-vet`}>Truy vết thực tập {p.code}</Link></li>)}
    </ul>}
  </div>
}

/** The earlier X-03 address /thuc-tap/:id/lich-su keeps working. */
export function LegacyTraceRedirect() {
  const { id } = useParams()
  return <Navigate to={`/thuc-tap/${id}/truy-vet`} replace />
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
      <LifecycleLink id={placement.id} />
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
