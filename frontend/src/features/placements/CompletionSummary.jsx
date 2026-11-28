import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fileUrl } from '../../api/documents.js'
import { changePeriodOverride, changePlannedEndDate, getCompletion, getTraceSteps } from '../../api/placements.js'
import { useSession } from '../../app/session.jsx'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Select } from '../../components/Select.jsx'
import { FlagChip } from '../../components/StatusPill.jsx'
import { TextField } from '../../components/TextField.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { formatDate, formatDateTime, todayIso } from '../../lib/format.js'
import styles from './placements.module.css'

const NOT_REACHED = 'Chưa đến bước này'

function at(instant) { return instant ? <time dateTime={instant} className="num">{formatDateTime(instant)}</time> : null }

/** A step of the chain. `condition` marks one of the four completion conditions (✓ met, ○ missing). */
function Step({ title, reached, condition = false, children }) {
  const marker = condition ? (reached ? '✓' : '○') : (reached ? '●' : '○')
  return <li className={reached ? styles.traceStep : `${styles.traceStep} ${styles.traceMuted}`}>
    <span className={condition && reached ? styles.completionDone : styles.traceMarker} aria-hidden="true">{marker}</span>
    <span className={styles.titleCell}>
      <strong>{title}{condition && <span className={styles.conditionTag}> · điều kiện hoàn tất</span>}</strong>
      {children}
    </span>
  </li>
}

/**
 * "Tiến trình thực tập" (DEC-17): the one panel of a placement's progress, on the Tổng quan of every dossier. It is
 * the X-03 lifecycle trace (FR-64) — the cover above it is the Student step — with the four completion conditions
 * (FR-62) as marked steps, each with its date and actor, so nothing is shown twice. Scope comes from the server: a
 * Company user gets the summary steps and its own evaluation; no step carries a score (PA-13). The Coordinator
 * changes the planned end date and the period decision at the period step (FR-59, PA-07, PA-35); staff download the
 * current final report at the report step (PA-11).
 */
export function CompletionSummary({ placement, coordinator = false }) {
  const client = useQueryClient()
  const { user } = useSession()
  const query = useQuery({ queryKey: ['placements', 'completion', placement.id], queryFn: () => getCompletion(placement.id) })
  const trace = useQuery({ queryKey: ['placements', 'trace-steps', String(placement.id)], queryFn: () => getTraceSteps(placement.id), retry: false })
  const [date, setDate] = useState(placement.plannedEndDate)
  const [override, setOverride] = useState(null)
  const [action, setAction] = useState(null)
  const active = ['APPROVED', 'IN_PROGRESS'].includes(placement.status)
  const cancelled = placement.status === 'CANCELLED'
  // PA-35: "Đã kết thúc" cannot be chosen before the start date; the server enforces it (409 PERIOD_NOT_STARTED).
  const notStarted = todayIso() < placement.startDate
  const staff = ['LECTURER', 'COORDINATOR'].includes(user.role)
  const c = query.data
  const s = trace.data
  const met = c ? [c.periodEnded, c.finalReport, c.companyEvaluation, c.lecturerEvaluation].filter(Boolean).length : 0

  async function confirm(reason) {
    try {
      if (action === 'date') await changePlannedEndDate(placement.id, date, reason, placement.version)
      else await changePeriodOverride(placement.id, override ?? c.periodOverride, reason, placement.version)
    } catch (failure) {
      await client.invalidateQueries({ queryKey: ['placements'] }) // the next try sends the current version
      throw failure
    }
    setAction(null)
    // Completing the placement also changes what may be reopened.
    await Promise.all(['placements', 'evaluation'].map((key) => client.invalidateQueries({ queryKey: [key] })))
  }

  const evaluation = (step, done) => step?.status === 'DRAFT' && !done ? <span className={styles.meta}>Đang có bản nháp, chưa nộp</span>
    : done && step?.submittedAt ? <span className={styles.meta}>Nộp {at(step.submittedAt)}</span> : null

  return <section className={styles.panel} aria-labelledby={`tien-trinh-${placement.id}`}>
    <div className={styles.inlineActions}>
      <h2 id={`tien-trinh-${placement.id}`} className={styles.panelTitle}>Tiến trình thực tập</h2>
      {c && !cancelled && <span className={`${styles.meta} num`}>{met}/4 điều kiện hoàn tất</span>}
    </div>
    {(query.isPending || trace.isPending) && <div aria-busy="true"><Skeleton width="80%" /></div>}
    {query.isError && <BlockError message="Không tải được điều kiện hoàn tất." onRetry={() => query.refetch()} />}
    {trace.isError && <BlockError message={trace.error?.message || 'Không tải được tiến trình thực tập.'} onRetry={() => trace.refetch()} />}
    {c && cancelled && <p className={styles.meta}>Không áp dụng: thực tập đã bị hủy.</p>}
    {c && s && <ol className={styles.trace} aria-label="Các bước thực tập">
      {s.application && <Step title="Đơn ứng tuyển" reached={Boolean(s.application.submittedAt)}>
        <span className={styles.meta}>Nộp {at(s.application.submittedAt)}{s.application.decidedAt && <> · duyệt {at(s.application.decidedAt)}{s.application.decidedBy && <> · {s.application.decidedBy}</>}</>}</span>
      </Step>}
      <Step title="Thực tập được duyệt" reached>
        <span className={styles.meta}>{at(s.approved.approvedAt)}{s.approved.approvedBy && <> · {s.approved.approvedBy}</>}</span>
      </Step>
      {s.progress && <Step title="Tiến độ" reached={s.progress.updates > 0 || s.progress.milestonesCompleted > 0}>
        <span className={styles.meta}>
          <span className="num">{s.progress.updates}</span> báo cáo tiến độ · <span className="num">{s.progress.comments}</span> nhận xét ·{' '}
          <span className="num">{s.progress.milestonesCompleted}/{s.progress.milestonesTotal}</span> mốc công việc hoàn thành
        </span>
      </Step>}
      {!cancelled && <>
        <Step title="Kết thúc thời gian thực tập" condition reached={c.periodEnded}>
          <span>{c.periodEnded ? 'Thời gian thực tập đã kết thúc' : 'Thời gian thực tập chưa kết thúc'}</span>
          <span className={styles.meta}>Ngày kết thúc dự kiến <span className="num">{formatDate(placement.plannedEndDate)}</span></span>
          {coordinator && c.periodOverride !== 'NONE' && <span className={styles.meta}>Quyết định thời hạn: {c.periodOverride === 'ENDED' ? 'Đã kết thúc' : 'Chưa kết thúc'}</span>}
          {coordinator && active && <div className={styles.rail}>
            <TextField label="Ngày kết thúc dự kiến" type="date" value={date} min={placement.startDate} onChange={(e) => setDate(e.target.value)} />
            <Button disabled={!date || date <= placement.startDate || date === placement.plannedEndDate} onClick={() => setAction('date')}>Điều chỉnh ngày kết thúc</Button>
            <Select label="Quyết định thời hạn" value={override ?? c.periodOverride} options={[
              { value: 'NONE', label: 'Theo ngày kết thúc dự kiến' }, { value: 'ENDED', label: 'Đã kết thúc', disabled: notStarted }, { value: 'NOT_ENDED', label: 'Chưa kết thúc' },
            ]} help={notStarted ? `Chỉ chọn được "Đã kết thúc" từ ngày bắt đầu thực tập (${formatDate(placement.startDate)}).` : undefined}
            onChange={(e) => setOverride(e.target.value)} />
            <Button disabled={(override ?? c.periodOverride) === c.periodOverride} onClick={() => setAction('override')}>Cập nhật quyết định thời hạn</Button>
          </div>}
        </Step>
        <Step title="Báo cáo cuối kỳ" condition reached={c.finalReport}>
          <span>{c.finalReport ? 'Đã có báo cáo cuối kỳ' : 'Sinh viên chưa nộp báo cáo cuối kỳ'}</span>
          {s.report?.currentVersion != null && <span className={styles.meta}>Phiên bản <span className="num">{s.report.currentVersion}</span> · nộp {at(s.report.submittedAt)}</span>}
          {staff && s.report?.fileId && <span className={styles.meta}><a href={fileUrl(s.report.fileId)} download>Tải xuống báo cáo cuối kỳ</a> · {s.report.fileName}</span>}
        </Step>
        <Step title="Đánh giá của doanh nghiệp" condition reached={c.companyEvaluation}>
          <span>{c.companyEvaluation ? 'Doanh nghiệp đã nộp đánh giá' : 'Doanh nghiệp chưa nộp đánh giá'}</span>
          {evaluation(s.companyEvaluation, c.companyEvaluation)}
        </Step>
        <Step title="Đánh giá của giảng viên" condition reached={c.lecturerEvaluation}>
          <span>{c.lecturerEvaluation ? 'Giảng viên đã nộp đánh giá' : 'Giảng viên chưa nộp đánh giá'}</span>
          {evaluation(s.lecturerEvaluation, c.lecturerEvaluation)}
        </Step>
      </>}
      {cancelled
        ? <Step title="Đã hủy" reached>
          <span className={styles.meta}>{at(s.outcome.cancelledAt)}{s.outcome.cancelledBy && <> · {s.outcome.cancelledBy}</>}</span>
          {s.outcome.cancellationReason && <span className={styles.meta}>Lý do: {s.outcome.cancellationReason}</span>}
        </Step>
        : <Step title="Hoàn thành" reached={s.outcome.status === 'COMPLETED'}>
          <span className={styles.meta}>{s.outcome.status === 'COMPLETED' ? at(s.outcome.completedAt) : `${NOT_REACHED} · hệ thống tự hoàn tất khi đủ bốn điều kiện`}</span>
        </Step>}
    </ol>}
    {coordinator && <ConfirmDialog open={Boolean(action)} title={action === 'date' ? 'Điều chỉnh ngày kết thúc?' : 'Cập nhật quyết định thời hạn?'}
      reasonLabel="Lý do" reasonRequired confirmLabel="Xác nhận" busyLabel="Đang lưu…" onConfirm={confirm} onClose={() => setAction(null)}>
      <p>Thay đổi chỉ áp dụng cho hồ sơ thực tập này. Báo cáo và hai đánh giá vẫn phải được nộp để hoàn tất.</p>
    </ConfirmDialog>}
  </section>
}

const CONDITIONS = [
  ['periodEnded', 'Thời gian thực tập kết thúc', 'chưa hết đợt'],
  ['finalReport', 'Báo cáo cuối kỳ', 'báo cáo cuối kỳ'],
  ['companyEvaluation', 'Đánh giá của doanh nghiệp', 'đánh giá doanh nghiệp'],
  ['lecturerEvaluation', 'Đánh giá của giảng viên', 'đánh giá giảng viên'],
]

/**
 * CompletionMini (COMPONENT-INVENTORY; K-05, L-02, C-04): four squares plus a visible text with the missing conditions
 * (FR-62), read from the list row itself, so a page of rows needs no extra request per row.
 */
export function CompletionMini({ placement }) {
  const c = placement.completion
  if (!c || placement.status === 'CANCELLED') return <span className={styles.meta}>Không áp dụng</span>
  const met = CONDITIONS.filter(([key]) => c[key]).length
  const missing = CONDITIONS.filter(([key]) => !c[key]).map(([, , short]) => short)
  return <span className={styles.mini}>
    <span className={styles.miniSquares} aria-hidden="true" title={CONDITIONS.map(([key, label]) => `${label}: ${c[key] ? 'đạt' : 'chưa đạt'}`).join(' · ')}>
      {CONDITIONS.map(([key]) => <span key={key} className={c[key] ? styles.miniDone : styles.miniMissing} />)}
    </span>
    <span className={styles.titleCell}>
      <span className="num">{met}/4 điều kiện</span>
      {missing.length > 0 && <span className={styles.sub}>Thiếu: {missing.join(', ')}</span>}
    </span>
  </span>
}

/** "Đã hết đợt" (FR-58) for a placement that is still open: the period has ended but it is not Completed yet. */
export function PeriodEndedFlag({ placement }) {
  if (!placement.completion?.periodEnded || !['APPROVED', 'IN_PROGRESS'].includes(placement.status)) return null
  return <FlagChip tone="ended">Đã hết đợt</FlagChip>
}
