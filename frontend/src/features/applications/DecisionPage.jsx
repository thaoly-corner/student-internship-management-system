import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, Check, CircleAlert } from 'lucide-react'
import { approveApplication, getApplication, rejectApplication } from '../../api/applications.js'
import { listLecturers } from '../../api/people.js'
import { ApiError } from '../../api/http.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { FactsGrid } from '../../components/FactsGrid.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { Select } from '../../components/Select.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { FlagChip, StatusPill } from '../../components/StatusPill.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { formatDate, formatDateRange, formatDateTime } from '../../lib/format.js'
import { WORK_MODE } from '../postings/postingLabels.js'
import { StudentFacts, studentSubline } from '../students/StudentFacts.jsx'
import { APPLICATION_STATUS, PLACEMENT_STATUS } from './applicationLabels.js'
import styles from './applications.module.css'

const NOTE_MAX = 2000

/**
 * K-04 Xét duyệt đơn ứng tuyển (T5 Decision; FR-25, FR-26 with FR-27 to FR-30, FR-75). The main column is the
 * student's read-only profile (X-04, FR-08) and the posting; the rail holds the server-computed checks and the
 * decision. A failed check disables "Duyệt" and quotes the server's refusal; rejecting stays possible. After a
 * decision the next Pending application opens (QueueNext) with a notice of what was decided.
 */
export function DecisionPage() {
  const { id } = useParams()
  return <Decision key={id} id={id} />
}

function Decision({ id }) {
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['applications', 'detail', id], queryFn: () => getApplication(id) })
  const lecturers = useQuery({ queryKey: ['lecturers'], queryFn: listLecturers })
  const [lecturerId, setLecturerId] = useState('')
  const [note, setNote] = useState('')
  const [dialog, setDialog] = useState(null)
  const [refusal, setRefusal] = useState('')

  if (query.isError && query.error instanceof ApiError && query.error.status === 404) return <ErrorPage code="404" />
  const app = query.data
  const pending = app?.status === 'PENDING'
  const noteError = note.length > NOTE_MAX ? 'Ghi chú tối đa 2.000 ký tự.' : ''
  const lecturerName = lecturers.data?.find((l) => String(l.id) === lecturerId)?.fullName

  async function decide(action) {
    const body = { note: note.trim(), version: app.version }
    const decided = action === 'approve'
      ? await approveApplication(app.id, { ...body, lecturerId: lecturerId ? Number(lecturerId) : null })
      : await rejectApplication(app.id, body)
    await queryClient.invalidateQueries({ queryKey: ['applications'] })
    await queryClient.invalidateQueries({ queryKey: ['postings'] })
    setDialog(null)
    const who = decided.student.fullName
    const when = formatDateTime(decided.decidedAt)
    const by = decided.decidedByName ? ` · ${decided.decidedByName}` : ''
    const notice = action === 'approve'
      ? `Đã duyệt đơn của ${who}. Đã tạo thực tập ${decided.placement?.code ?? ''} lúc ${when}${by}.`
      : `Đã từ chối đơn của ${who} lúc ${when}${by}.`
    const next = decided.queue?.nextPendingId
    navigate(next ? `/dpv/don/${next}` : `/dpv/don/${decided.id}`, { replace: true, state: { notice, decidedId: decided.id, queueDone: !next } })
  }

  async function confirm(action) {
    try {
      await decide(action)
    } catch (error) {
      if (error instanceof ApiError && (error.code === 'APPLICATION_NOT_PENDING' || error.code === 'STALE_STATE')) {
        setDialog(null)
        setRefusal(error.message)
        await query.refetch()
        return
      }
      await query.refetch() // e.g. BR2 or slots changed meanwhile: the checks refresh behind the dialog
      throw error // shown inside the dialog
    }
  }

  const queue = app?.queue
  const state = location.state

  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/dpv/don', label: 'Đơn ứng tuyển' }]} current={app?.student.fullName ?? 'Đơn ứng tuyển'} />
      {query.isPending && <div aria-busy="true"><Skeleton width={360} height={28} /></div>}
      {query.isError && <BlockError message="Không tải được đơn ứng tuyển." onRetry={() => query.refetch()} />}
      {app && (
        <>
          <PageHeader title={app.student.fullName}
            subline={pending && queue?.position ? <span className="num">Đơn {queue.position}/{queue.total} chờ xét duyệt</span> : app.posting.title} />
          {state?.notice && (
            <Notice tone="success">
              {state.notice}{' '}
              {state.queueDone ? 'Đã xử lý hết đơn chờ xét duyệt.' : queue?.total ? `Còn ${queue.total} đơn chờ xét duyệt.` : ''}{' '}
              {state.decidedId && String(state.decidedId) !== String(app.id) && <Link to={`/dpv/don/${state.decidedId}`}>Xem đơn vừa xử lý</Link>}
            </Notice>
          )}
          {refusal && <Notice tone="error">{refusal}</Notice>}
          <div className={styles.split}>
            <div className={styles.main}>
              <section className={styles.panel} aria-labelledby="ho-so-sinh-vien">
                <h2 id="ho-so-sinh-vien" className={styles.sectionTitle}>Hồ sơ sinh viên</h2>
                <p className={styles.meta}>{studentSubline(app.student)}</p>
                <StudentFacts student={app.student} />
              </section>
              <section className={styles.panel} aria-labelledby="tin-ung-tuyen">
                <h2 id="tin-ung-tuyen" className={styles.sectionTitle}>Tin thực tập</h2>
                <FactsGrid items={[
                  { label: 'Vị trí', value: app.posting.title, wide: true },
                  { label: 'Doanh nghiệp', value: app.posting.companyName },
                  { label: 'Kỳ thực tập', value: app.posting.term.status === 'CLOSED' ? `${app.posting.term.name} (đã đóng)` : app.posting.term.name },
                  { label: 'Số chỗ', value: `Còn ${Math.max(app.eligibility.slotsTotal - app.eligibility.slotsFilled, 0)}/${app.eligibility.slotsTotal} chỗ`, numeric: true },
                  { label: 'Địa điểm / hình thức', value: `${app.posting.location} · ${WORK_MODE[app.posting.workMode]}` },
                  { label: 'Hạn nộp hồ sơ', value: formatDate(app.posting.applicationDeadline), numeric: true },
                  { label: 'Thời gian thực tập', value: formatDateRange(app.posting.startDate, app.posting.endDate), numeric: true },
                  { label: 'Ngày nộp đơn', value: formatDateTime(app.submittedAt), numeric: true },
                ]} />
              </section>
            </div>
            <aside className={styles.rail} aria-label="Quyết định">
              {pending ? (
                <>
                  <Checks eligibility={app.eligibility} termName={app.posting.term.name} />
                  <div className={styles.panel}>
                    <h2 className={styles.panelTitle}>Quyết định</h2>
                    <Select label="Giảng viên hướng dẫn" value={lecturerId} placeholder="Chưa phân công"
                      help="Có thể phân công sau, trước khi sinh viên báo cáo tiến độ."
                      options={(lecturers.data ?? []).map((l) => ({ value: String(l.id), label: l.fullName }))}
                      onChange={(event) => setLecturerId(event.target.value)} disabled={!app.eligibility.canApprove} />
                    <TextArea label="Ghi chú quyết định" value={note} error={noteError} help="Không bắt buộc. Sinh viên sẽ thấy ghi chú này."
                      onChange={(event) => setNote(event.target.value)} />
                    <div className={styles.actions}>
                      <Button variant="primary" block disabled={!app.eligibility.canApprove || Boolean(noteError)}
                        reasonId={!app.eligibility.canApprove ? 'ly-do-khong-duyet' : undefined}
                        onClick={() => { setRefusal(''); setDialog('approve') }}>Duyệt</Button>
                      <Button variant="danger" block disabled={Boolean(noteError)}
                        onClick={() => { setRefusal(''); setDialog('reject') }}>Từ chối…</Button>
                    </div>
                  </div>
                </>
              ) : (
                <Outcome app={app} />
              )}
              {!pending && queue?.nextPendingId && <Link to={`/dpv/don/${queue.nextPendingId}`}>Mở đơn chờ xét duyệt tiếp theo</Link>}
              <Link to="/dpv/don">Về danh sách</Link>
            </aside>
          </div>

          <ConfirmDialog open={dialog === 'approve'} title={`Duyệt đơn của ${app.student.fullName} cho tin “${app.posting.title}”?`}
            confirmLabel="Duyệt đơn" busyLabel="Đang duyệt…" onConfirm={() => confirm('approve')} onClose={() => setDialog(null)}>
            Hệ thống sẽ tạo hồ sơ thực tập tại {app.posting.companyName} và sao chép mẫu mốc công việc.
            {' '}Giảng viên hướng dẫn: {lecturerName ?? 'chưa phân công (cần phân công sau)'}.
          </ConfirmDialog>
          <ConfirmDialog open={dialog === 'reject'} title={`Từ chối đơn của ${app.student.fullName} cho tin “${app.posting.title}”?`}
            confirmLabel="Từ chối đơn" busyLabel="Đang gửi…" danger onConfirm={() => confirm('reject')} onClose={() => setDialog(null)}>
            Sinh viên sẽ thấy trạng thái Bị từ chối{note.trim() ? ' kèm ghi chú quyết định' : ''}. Quyết định này không hoàn tác được.
          </ConfirmDialog>
        </>
      )}
    </div>
  )
}

/** "Kiểm tra điều kiện" (PAGE-LAYOUTS K-04): each rule as a row with its state in words and a glyph. */
function Checks({ eligibility: e, termName }) {
  const rows = [
    { ok: e.pending, text: 'Đơn đang chờ xét duyệt' },
    {
      ok: !e.activePlacementCode,
      text: 'Sinh viên chưa có thực tập hiệu lực trong kỳ',
      detail: e.activePlacementCode ? `Đã có ${e.activePlacementCode}` : undefined,
    },
    { ok: e.slotsFilled < e.slotsTotal, text: 'Tin còn chỗ', detail: `Đã duyệt ${e.slotsFilled}/${e.slotsTotal} chỗ` },
  ]
  if (!e.termOpen) rows.push({ ok: false, text: 'Kỳ thực tập đang mở', detail: `${termName} đã đóng` })
  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>Kiểm tra điều kiện</h2>
      <ul className={styles.checks}>
        {rows.map((row) => {
          const Icon = row.ok ? Check : Ban
          return (
            <li key={row.text} className={`${styles.check} ${row.ok ? styles.checkOk : styles.checkFail}`}>
              <Icon size={16} strokeWidth={2} aria-hidden="true" className={styles.checkIcon} />
              <span className={styles.checkText}>
                <span>{row.text}: <strong>{row.ok ? 'đạt' : 'không đạt'}</strong></span>
                {row.detail && <span className={`${styles.meta} num`}>{row.detail}</span>}
              </span>
            </li>
          )
        })}
      </ul>
      {e.refusal && (
        <p id="ly-do-khong-duyet" className={styles.refusal}>
          <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className={styles.refusalIcon} />
          {e.refusal}
        </p>
      )}
    </div>
  )
}

/** A decided or withdrawn application: what happened, when, by whom, with the note (FR-30). */
function Outcome({ app }) {
  const meta = APPLICATION_STATUS[app.status]
  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>Quyết định</h2>
      <StatusPill tone={meta.tone}>{meta.label}</StatusPill>
      {app.status === 'WITHDRAWN' ? (
        <p className={styles.meta}>Sinh viên đã rút đơn lúc <span className="num">{formatDateTime(app.withdrawnAt)}</span>.</p>
      ) : (
        <p className={styles.meta}>
          {app.status === 'APPROVED' ? 'Duyệt' : 'Từ chối'} lúc <span className="num">{formatDateTime(app.decidedAt)}</span>
          {app.decidedByName ? ` · ${app.decidedByName}` : ''}
        </p>
      )}
      {app.decisionNote && <p className={styles.noteBox}><strong>Ghi chú: </strong>{app.decisionNote}</p>}
      {app.placement && (
        <>
          <p>Thực tập <strong className="num">{app.placement.code}</strong></p>
          <StatusPill tone={PLACEMENT_STATUS[app.placement.status].tone}>{PLACEMENT_STATUS[app.placement.status].label}</StatusPill>
          {app.placement.lecturerName
            ? <p className={styles.meta}>Giảng viên hướng dẫn: {app.placement.lecturerName}</p>
            : <FlagChip tone="waiting">Cần phân công giảng viên</FlagChip>}
        </>
      )}
    </div>
  )
}
