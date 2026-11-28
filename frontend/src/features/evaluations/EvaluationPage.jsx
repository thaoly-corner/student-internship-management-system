import { useState } from 'react'
import { useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getEvaluation, reopenEvaluation, saveEvaluation } from '../../api/evaluations.js'
import { getPlacement } from '../../api/placements.js'
import { ApiError } from '../../api/http.js'
import { useSession } from '../../app/session.jsx'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { useInDossier } from '../../components/Dossier.jsx'
import { BlockError, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { TextField } from '../../components/TextField.jsx'
import { formatDateTime } from '../../lib/format.js'
import { useUnsavedGuard } from '../../lib/useUnsavedGuard.jsx'
import { vi } from '../../strings/vi.js'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import styles from './evaluations.module.css'

const labels = { COMPANY: 'Đánh giá của doanh nghiệp', LECTURER: 'Đánh giá của giảng viên' }
const draftOf = (rows, comments) => JSON.stringify([rows.map((row) => [row.value, row.comment]), comments])
const failureMessage = (error) => error instanceof ApiError ? (error.fieldErrors[0]?.message ?? error.message) : 'Không kết nối được máy chủ. Vui lòng thử lại.'

export function EvaluationPage() {
  const { id } = useParams()
  const { user } = useSession()
  const type = user.role === 'COMPANY' ? 'COMPANY' : 'LECTURER'
  const inDossier = useInDossier()
  const query = useQuery({ queryKey: ['evaluation', id, type], queryFn: () => getEvaluation(id, type), retry: false })
  const placement = useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id), retry: false })
  // FR-04: a record outside the caller's scope (404) or role (403) shows X-02, not a broken page.
  const denied = [query, placement].map((q) => q.error).find((e) => e instanceof ApiError && (e.status === 403 || e.status === 404))
  if (denied) return <ErrorPage code={String(denied.status)} />
  const back = user.role === 'COMPANY' ? '/dn/sinh-vien' : '/gv/sinh-vien'
  return <div className={styles.page}>
    <Breadcrumb items={[{ to: back, label: user.role === 'COMPANY' ? 'Sinh viên thực tập' : 'Sinh viên hướng dẫn' }]} current={placement.data?.student.fullName ?? 'Đánh giá'} />
    <PageHeader title={labels[type]} subline={placement.data && !inDossier ? `${placement.data.student.fullName} · ${placement.data.code}` : undefined} />
    {(query.isPending || placement.isPending) && <div aria-busy="true"><Skeleton width="60%" height={32} /></div>}
    {(query.isError || placement.isError) && <BlockError message={failureMessage(query.error ?? placement.error)} onRetry={() => { query.refetch(); placement.refetch() }} />}
    {query.data && placement.data && <EvaluationForm key={`${query.data.id}-${query.data.version}`} placementId={id} evaluation={query.data} />}
  </div>
}

function EvaluationForm({ placementId, evaluation }) {
  const client = useQueryClient()
  const [rows, setRows] = useState(() => evaluation.criteria.map((c) => ({ ...c, value: c.score == null ? '' : String(c.score), comment: c.comment ?? '' })))
  const [comments, setComments] = useState(evaluation.comments ?? '')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [version, setVersion] = useState(evaluation.version)
  const [evaluationId, setEvaluationId] = useState(evaluation.id)
  const [status, setStatus] = useState(evaluation.status)
  const [submittedAt, setSubmittedAt] = useState(evaluation.submittedAt)
  const editable = evaluation.canEdit && status === 'DRAFT'
  const [savedDraft, setSavedDraft] = useState(() => draftOf(rows, comments))
  const leave = useUnsavedGuard(editable && !busy && draftOf(rows, comments) !== savedDraft, vi.common.leaveDialog)
  function updateRow(id, change) { setRows((items) => items.map((row) => row.id === id ? { ...row, ...change } : row)); setError('') }
  function payload(submit) {
    const values = rows.map((r) => ({ ...r, normalized: r.value.trim().replace(',', '.') }))
    if (values.some((r) => r.normalized && (!/^\d{1,2}(\.\d)?$/.test(r.normalized) || Number(r.normalized) > 10))) {
      setError('Điểm phải từ 0 đến 10, tối đa một chữ số thập phân.'); return null
    }
    if (submit && values.some((r) => !r.normalized)) { setError('Vui lòng chấm điểm tất cả tiêu chí trước khi nộp.'); return null }
    return { id: evaluationId, version, comments, scores: values.map((r) => ({ criterionId: r.id, score: r.normalized ? Number(r.normalized) : null, comment: r.comment })) }
  }
  async function save(submit) {
    const body = payload(submit)
    if (!body) { setConfirming(false); return }
    setBusy(true); setError(''); setNotice('')
    try {
      const result = await saveEvaluation(placementId, evaluation.type, body, submit)
      setEvaluationId(result.id); setVersion(result.version); setStatus(result.status); setSubmittedAt(result.submittedAt)
      setSavedDraft(draftOf(rows, comments))
      setConfirming(false); setNotice(submit ? 'Đã nộp đánh giá.' : 'Đã lưu bản nháp.')
      await client.invalidateQueries({ queryKey: ['placements'] })
    } catch (failure) { setError(failureMessage(failure)); setConfirming(false) }
    finally { setBusy(false) }
  }
  return <section className={styles.panel} aria-labelledby="danh-gia-tieu-chi">
    <div className={styles.heading}><h2 id="danh-gia-tieu-chi">Tiêu chí đánh giá</h2><span className={styles.status}>{status === 'SUBMITTED' ? 'Đã nộp' : 'Bản nháp'}</span></div>
    {status === 'SUBMITTED' && <ReadOnlyBanner>Đã nộp {formatDateTime(submittedAt)} · chỉ xem. Liên hệ điều phối viên để mở lại.</ReadOnlyBanner>}
    {!evaluation.canEdit && status !== 'SUBMITTED' && <ReadOnlyBanner>Thực tập đã kết thúc · chỉ xem.</ReadOnlyBanner>}
    <p className={styles.help}>Chấm điểm từ 0 đến 10, tối đa một chữ số thập phân. Nhận xét không bắt buộc.</p>
    {notice && <Notice tone="success">{notice}</Notice>}{error && <Notice tone="error">{error}</Notice>}
    <form onSubmit={(event) => { event.preventDefault(); save(false) }}>
      <div className={styles.criteria}>{rows.map((row, index) => <div className={styles.criterion} key={row.id}>
        <div className={styles.criterionHeader}><span className={styles.number}>{index + 1}</span><h3>{row.label}</h3></div>
        <div className={styles.fields}><TextField id={`diem-${row.id}`} label="Điểm" inputMode="decimal" value={row.value} disabled={!editable || busy} placeholder="0–10" onChange={(e) => updateRow(row.id, { value: e.target.value })} />
          <TextArea id={`nhan-xet-${row.id}`} label="Nhận xét tiêu chí" value={row.comment} maxLength={2000} disabled={!editable || busy} onChange={(e) => updateRow(row.id, { comment: e.target.value })} /></div>
      </div>)}</div>
      <TextArea id="nhan-xet-chung" label="Nhận xét chung" value={comments} maxLength={2000} disabled={!editable || busy} onChange={(e) => setComments(e.target.value)} />
      {editable && <div className={styles.actions}><Button type="submit" busy={busy} busyLabel="Đang lưu…">Lưu nháp</Button><Button variant="primary" disabled={busy} onClick={() => { if (payload(true)) setConfirming(true) }}>Nộp đánh giá</Button></div>}
    </form>
    <ConfirmDialog open={confirming} title="Nộp đánh giá?" confirmLabel="Nộp đánh giá" busyLabel="Đang nộp…" onConfirm={() => save(true)} onClose={() => setConfirming(false)}>Sau khi nộp, phiếu chỉ được xem cho đến khi điều phối viên mở lại.</ConfirmDialog>
    {leave}
  </section>
}

export function CoordinatorEvaluations({ placementId }) {
  return <section className={styles.panel} aria-labelledby="danh-gia-dpv"><h2 id="danh-gia-dpv">Đánh giá</h2>
    <CoordinatorEvaluation placementId={placementId} type="COMPANY" /><CoordinatorEvaluation placementId={placementId} type="LECTURER" />
  </section>
}
function CoordinatorEvaluation({ placementId, type }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['evaluation', String(placementId), type], queryFn: () => getEvaluation(placementId, type) })
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState('')
  async function reopen(reason) {
    try { await reopenEvaluation(placementId, type, query.data.version, reason) }
    catch (failure) { await query.refetch(); throw failure } // the next try sends the current version
    setOpen(false); setNotice('Đã mở lại đánh giá.')
    // The progress panel and the action history of the same page change with the evaluation.
    await Promise.all([query.refetch(), client.invalidateQueries({ queryKey: ['placements'] })])
  }
  return <div className={styles.coordinatorRow}>
    <strong>{labels[type]}</strong>
    {query.isPending && <Skeleton width="80%" />}
    {query.isError && <BlockError message="Không tải được đánh giá." onRetry={() => query.refetch()} />}
    {query.data && <><p className={styles.help}>{!query.data.id ? 'Chưa có đánh giá' : query.data.status === 'SUBMITTED' ? `Đã nộp · ${formatDateTime(query.data.submittedAt)}` : 'Bản nháp'}</p>
      {query.data.canReopen && <Button onClick={() => setOpen(true)}>Mở lại đánh giá</Button>}
      {notice && <Notice tone="success">{notice}</Notice>}
      <ConfirmDialog open={open} title={`Mở lại ${labels[type].toLowerCase()}?`} confirmLabel="Mở lại đánh giá" busyLabel="Đang mở lại…" reasonLabel="Lý do mở lại" reasonRequired onConfirm={reopen} onClose={() => setOpen(false)}>Phiếu sẽ trở về bản nháp để người phụ trách chỉnh sửa và nộp lại.</ConfirmDialog>
    </>}
  </div>
}
