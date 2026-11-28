import { FinalReport } from '../documents/FinalReport.jsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../api/http.js'
import { listPlacements, getPlacement } from '../../api/placements.js'
import { addComment, awaitingComment, editProgress, getProgress, listProgress, reportingWeeks, submitProgress } from '../../api/progress.js'
import { fileUrl, listDocuments } from '../../api/documents.js'
import { useSession } from '../../app/session.jsx'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button, ButtonLink } from '../../components/Button.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { FileField } from '../../components/FileField.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { useInDossier } from '../../components/Dossier.jsx'
import { Select } from '../../components/Select.jsx'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { checkFile } from '../../lib/files.js'
import { formatDateTime, formatFileSize, weekLabel } from '../../lib/format.js'
import { useUnsavedGuard } from '../../lib/useUnsavedGuard.jsx'
import { vi } from '../../strings/vi.js'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { pickOwnPlacement } from '../documents/DocumentsPage.jsx'
import { ProgressTab } from '../placements/DossierTabs.jsx'
import styles from './progress.module.css'

export const NO_LECTURER = 'Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ.'
const FIELDS = { weekStart: 'bao-cao-tuan', completedWork: 'bao-cao-cong-viec', blockers: 'bao-cao-vuong-mac', nextSteps: 'bao-cao-ke-hoach', file: 'bao-cao-tep' }
const LABELS = { completedWork: 'Công việc đã làm', blockers: 'Vướng mắc', nextSteps: 'Kế hoạch tiếp theo' }

function useOwnPlacement() {
  const query = useQuery({ queryKey: ['placements', 'own'], queryFn: () => listPlacements({ size: 20 }) })
  return { query, placement: pickOwnPlacement(query.data?.items) }
}

/** S-07 Báo cáo tiến độ (FR-40, FR-41 S, FR-42; FR-76). */
export function ProgressListPage() {
  const { query, placement } = useOwnPlacement()
  const updates = useQuery({ queryKey: ['progress', placement?.id], queryFn: () => listProgress(placement.id), enabled: Boolean(placement) })
  const data = updates.data
  const columns = [
    { key: 'week', header: 'Tuần báo cáo', render: (u) => <Link to={`/thuc-tap/${placement.id}/bao-cao/${u.weekNumber}`}>{weekLabel(u.weekNumber, u.weekStart)}</Link> },
    { key: 'submitted', header: 'Ngày nộp', numeric: true, render: (u) => formatDateTime(u.submittedAt) },
    { key: 'comments', header: 'Nhận xét', render: (u) => u.commentCount ? <span className="num">{u.commentCount} nhận xét</span> : 'Chưa có' },
    {
      key: 'action', header: 'Thao tác', align: 'end', render: (u) => u.editable
        ? <Link to={`/sv/bao-cao/${u.id}/sua`} aria-label={`Sửa báo cáo tuần ${u.weekNumber}`}>Sửa</Link>
        : <Link to={`/thuc-tap/${placement.id}/bao-cao/${u.weekNumber}`} aria-label={`Xem báo cáo tuần ${u.weekNumber}`}>Xem</Link>,
    },
  ]
  return (
    <div className={styles.page}>
      <PageHeader title="Báo cáo tiến độ"
        actions={data?.canCreate ? <ButtonLink variant="primary" to="/sv/bao-cao/moi">Viết báo cáo tuần này</ButtonLink> : undefined} />
      {query.isPending && <Skeleton height={20} width="40%" />}
      {query.isError && <BlockError message="Không tải được thông tin thực tập." onRetry={() => query.refetch()} />}
      {query.isSuccess && !placement && (
        <EmptyState action={<Link to="/sv/don">Xem đơn ứng tuyển của tôi</Link>}>Bạn chưa có thực tập được duyệt trong kỳ đang mở.</EmptyState>
      )}
      {data?.createBlocked === 'LECTURER_REQUIRED' && <Notice tone="warning">{NO_LECTURER}</Notice>}
      {data?.createBlocked === 'PLACEMENT_READ_ONLY' && <Notice tone="info">Thực tập đã hoàn thành hoặc đã hủy · báo cáo chỉ xem được.</Notice>}
      {placement && (
        <DataTable caption="Báo cáo tiến độ" columns={columns} rows={data?.items} rowKey={(u) => u.id}
          loading={updates.isPending} error={updates.isError ? 'Không tải được báo cáo tiến độ.' : undefined}
          onRetry={() => updates.refetch()} emptyMessage="Chưa có báo cáo tiến độ nào." />
      )}
    </div>
  )
}

/** S-07 form (T4): /sv/bao-cao/moi and /sv/bao-cao/:updateId/sua. All four fields are required (FR-40). */
export function ProgressFormPage() {
  const { updateId } = useParams()
  const { query, placement } = useOwnPlacement()
  const existing = useQuery({ queryKey: ['progress', 'detail', updateId], queryFn: () => getProgress(updateId), enabled: Boolean(updateId) })
  const weeks = useQuery({ queryKey: ['progress', 'weeks', placement?.id], queryFn: () => reportingWeeks(placement.id), enabled: Boolean(placement) && !updateId })
  if (query.isPending || (updateId && existing.isPending) || (!updateId && placement && weeks.isPending)) return <div aria-busy="true"><Skeleton height={32} width="60%" /></div>
  if (existing.isError && existing.error instanceof ApiError && existing.error.status === 404) return <ErrorPage code="404" />
  if (query.isError || existing.isError || weeks.isError) return <BlockError message="Không tải được dữ liệu báo cáo." onRetry={() => { query.refetch(); existing.refetch(); weeks.refetch() }} />
  if (!placement) return <EmptyState action={<Link to="/sv/don">Xem đơn ứng tuyển của tôi</Link>}>Bạn chưa có thực tập được duyệt trong kỳ đang mở.</EmptyState>
  return <ProgressForm key={updateId ?? 'new'} placement={placement} update={existing.data} weeks={weeks.data ?? []} />
}

function ProgressForm({ placement, update, weeks }) {
  const navigate = useNavigate()
  const client = useQueryClient()
  const free = weeks.filter((w) => !w.updateId)
  const initial = { weekStart: update?.weekStart ?? free[0]?.weekStart ?? '', completedWork: update?.completedWork ?? '', blockers: update?.blockers ?? '', nextSteps: update?.nextSteps ?? '' }
  const [values, setValues] = useState(initial)
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [progress, setProgress] = useState(null)
  const [saved, setSaved] = useState(false)
  const summary = useRef(null)
  const busy = progress !== null
  const dirty = JSON.stringify(values) !== JSON.stringify(initial) || Boolean(file)
  const leave = useUnsavedGuard(dirty && !busy && !saved, vi.common.leaveDialog)
  useEffect(() => { if (attempt) summary.current?.focus() }, [attempt])
  const blocked = placement.lecturerNeeded && ['APPROVED', 'IN_PROGRESS'].includes(placement.status)
  const chosen = weeks.find((w) => w.weekStart === values.weekStart)

  function set(key, value) {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => { const r = { ...e }; delete r[key]; return r })
  }

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    const invalid = {}
    if (!update && !values.weekStart) invalid.weekStart = 'Vui lòng chọn tuần báo cáo.'
    if (!update && chosen?.updateId) invalid.weekStart = 'Tuần này đã có báo cáo. Bạn có thể sửa báo cáo đã gửi.'
    Object.entries(LABELS).forEach(([key, label]) => {
      if (!values[key].trim()) invalid[key] = key === 'blockers' ? 'Vui lòng nhập vướng mắc (ghi "Không có" nếu không có).' : `Vui lòng nhập ${label.toLowerCase()}.`
      else if (values[key].trim().length > 5000) invalid[key] = `${label} tối đa 5.000 ký tự.`
    })
    if (file) { const p = checkFile(file); if (p) invalid.file = p }
    setErrors(invalid)
    if (Object.keys(invalid).length) { setAttempt((n) => n + 1); return }
    setProgress(0)
    const body = { completedWork: values.completedWork.trim(), blockers: values.blockers.trim(), nextSteps: values.nextSteps.trim(), file }
    try {
      const result = update ? await editProgress(update, body, setProgress) : await submitProgress(placement.id, { ...body, weekStart: values.weekStart }, setProgress)
      setSaved(true)
      await client.invalidateQueries({ queryKey: ['progress'] })
      navigate(`/thuc-tap/${placement.id}/bao-cao/${result.weekNumber}`, { replace: true, state: { notice: update ? 'Đã lưu báo cáo tiến độ.' : 'Đã gửi báo cáo tiến độ.' } })
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors.length) setErrors(Object.fromEntries(failure.fieldErrors.map((e) => [e.field, e.message])))
      else setMessage(failure instanceof ApiError ? failure.message : vi.errors.network)
      setAttempt((n) => n + 1)
    } finally {
      setProgress(null)
    }
  }

  const errorList = [...Object.entries(errors).map(([key, text]) => ({ fieldId: FIELDS[key], message: text })), ...(message ? [{ message }] : [])]
  const title = update ? `Sửa báo cáo · ${weekLabel(update.weekNumber, update.weekStart)}` : 'Viết báo cáo tiến độ'
  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/sv/bao-cao', label: 'Báo cáo tiến độ' }]} current={update ? 'Sửa báo cáo' : 'Viết báo cáo'} />
      <PageHeader title={title} />
      {blocked && <Notice tone="warning">{NO_LECTURER}</Notice>}
      {!update && !blocked && free.length === 0 && <Notice tone="info">Không còn tuần nào cần báo cáo. Các tuần đã có báo cáo có thể sửa đến hết Chủ nhật của tuần đó.</Notice>}
      <form noValidate onSubmit={submit} className={styles.form}>
        {attempt > 0 && errorList.length > 0 && (
          <ErrorSummary ref={summary} errors={errorList} title={errorList.length === 1 && message ? 'Chưa gửi được.' : `Chưa gửi được. Vui lòng sửa ${errorList.length} lỗi:`} />
        )}
        {!update && (
          <Select id={FIELDS.weekStart} label="Tuần báo cáo" required value={values.weekStart} error={errors.weekStart}
            disabled={busy || blocked} onChange={(e) => set('weekStart', e.target.value)} placeholder={weeks.length ? undefined : 'Chưa có tuần nào'}
            help="Tuần tính từ thứ Hai đến Chủ nhật."
            options={weeks.map((w) => ({ value: w.weekStart, label: `${weekLabel(w.weekNumber, w.weekStart)}${w.updateId ? ' · đã có báo cáo — sửa' : ''}` }))} />
        )}
        {!update && chosen?.updateId && chosen.editable && <p className={styles.meta}>Tuần này đã có báo cáo. <Link to={`/sv/bao-cao/${chosen.updateId}/sua`}>Sửa báo cáo đã gửi</Link></p>}
        {Object.entries(LABELS).map(([key, label]) => (
          <TextArea key={key} id={FIELDS[key]} label={label} required value={values[key]} maxLength={5000} error={errors[key]}
            disabled={busy || blocked} onChange={(e) => set(key, e.target.value)} />
        ))}
        {update?.files?.length > 0 && <AttachmentList files={update.files} />}
        <FileField id={FIELDS.file} label="Tệp đính kèm" file={file} error={errors.file} progress={progress} disabled={busy || blocked}
          onChange={(next) => { setFile(next); setErrors((x) => { const r = { ...x }; delete r.file; const p = next && checkFile(next); return p ? { ...r, file: p } : r }) }} />
        <div className={styles.formActions}>
          <ButtonLink to="/sv/bao-cao">Về danh sách</ButtonLink>
          <Button type="submit" variant="primary" busy={busy} busyLabel="Đang gửi…" disabled={blocked}>{update ? 'Lưu báo cáo' : 'Gửi báo cáo'}</Button>
        </div>
      </form>
      {leave}
    </div>
  )
}

function AttachmentList({ files }) {
  return (
    <div className={styles.attachments}>
      <h3 className={styles.subTitle}>Tệp đính kèm</h3>
      <ul className={styles.fileList}>
        {files.map((f) => (
          <li key={f.id}><a href={fileUrl(f.id)} download aria-label={`Tải xuống ${f.name}`}>{f.name}</a> · <span className="num">{formatFileSize(f.sizeBytes)}</span></li>
        ))}
      </ul>
    </div>
  )
}

/** X-05 Chi tiết báo cáo tiến độ và nhận xét (FR-42, FR-43, FR-46 rail per PA-11). */
export function ProgressDetailPage() {
  const { id, tuan } = useParams()
  const { user } = useSession()
  const placement = useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id) })
  const list = useQuery({ queryKey: ['progress', Number(id)], queryFn: () => listProgress(id) })
  const summary = list.data?.items.find((u) => u.weekNumber === Number(tuan))
  const detail = useQuery({ queryKey: ['progress', 'detail', String(summary?.id)], queryFn: () => getProgress(summary.id), enabled: Boolean(summary) })
  const location = useLocation()
  const [notice, setNotice] = useState(location.state?.notice ?? '')

  if ((placement.isError && placement.error?.status === 404) || (list.isSuccess && !summary)) return <ErrorPage code="404" />
  if (placement.isError || list.isError || detail.isError) return <BlockError message="Không tải được báo cáo tiến độ." onRetry={() => { placement.refetch(); list.refetch(); detail.refetch() }} />
  if (!placement.data || !detail.data) return <div aria-busy="true"><Skeleton height={32} width="60%" /></div>
  const p = placement.data
  const u = detail.data
  const weekOf = (updateId) => list.data.items.find((x) => x.id === updateId)
  const back = user.role === 'STUDENT' ? { to: '/sv/bao-cao', label: 'Báo cáo tiến độ' }
    : user.role === 'LECTURER' ? { to: `/gv/thuc-tap/${p.id}/bao-cao`, label: `Báo cáo tiến độ · ${p.student.fullName}` }
      : { to: `/dpv/thuc-tap/${p.id}?muc=tien-do`, label: `Thực tập ${p.code}` }
  const staff = user.role !== 'STUDENT'

  return (
    <div className={styles.page}>
      <Breadcrumb items={[back]} current={`Báo cáo tuần ${u.weekNumber}`} />
      <p className={styles.compactHeader}>
        <strong>{p.student.fullName}</strong> · {p.company.name} · Giảng viên: {p.lecturer?.name ?? 'Chưa phân công'}
      </p>
      <PageHeader title={`Báo cáo ${weekLabel(u.weekNumber, u.weekStart).replace('Tuần', 'tuần')}`}
        subline={<span>Nộp <span className="num">{formatDateTime(u.submittedAt)}</span>{u.updatedAt && formatDateTime(u.updatedAt) !== formatDateTime(u.submittedAt) ? <> · cập nhật <span className="num">{formatDateTime(u.updatedAt)}</span></> : null}</span>}
        actions={u.canEdit ? <ButtonLink to={`/sv/bao-cao/${u.id}/sua`}>Sửa báo cáo</ButtonLink> : undefined} />
      {notice && <Notice tone="success">{notice}</Notice>}
      <div className={styles.split}>
        <div className={styles.main}>
          <section className={styles.section} aria-labelledby="ky-bao-cao">
            <h2 id="ky-bao-cao" className={styles.sectionTitle}>Kỳ báo cáo</h2>
            <p>{weekLabel(u.weekNumber, u.weekStart)}</p>
          </section>
          {Object.entries(LABELS).map(([key, label]) => (
            <section key={key} className={styles.section} aria-labelledby={`bc-${key}`}>
              <h2 id={`bc-${key}`} className={styles.sectionTitle}>{label}</h2>
              <p className={styles.body}>{u[key]}</p>
            </section>
          ))}
          {u.files.length > 0 && <AttachmentList files={u.files} />}
          <CommentThread update={u} onAdded={() => setNotice('Đã thêm nhận xét.')} />
        </div>
        <aside className={styles.rail} aria-label="Thông tin liên quan">
          {staff && <DocumentsRail placementId={p.id} />}
          <section className={styles.panel} aria-labelledby="bao-cao-khac">
            <h2 id="bao-cao-khac" className={styles.panelTitle}>Báo cáo khác</h2>
            <ul className={styles.weekNav}>
              {u.previousId && <li><Link to={`/thuc-tap/${p.id}/bao-cao/${weekOf(u.previousId)?.weekNumber}`} onClick={() => setNotice('')}>← Tuần {weekOf(u.previousId)?.weekNumber}</Link></li>}
              {u.nextId && <li><Link to={`/thuc-tap/${p.id}/bao-cao/${weekOf(u.nextId)?.weekNumber}`} onClick={() => setNotice('')}>Tuần {weekOf(u.nextId)?.weekNumber} →</Link></li>}
              {!u.previousId && !u.nextId && <li className={styles.meta}>Chưa có báo cáo khác.</li>}
            </ul>
          </section>
        </aside>
      </div>
    </div>
  )
}

function DocumentsRail({ placementId }) {
  const docs = useQuery({ queryKey: ['documents', placementId], queryFn: () => listDocuments(placementId) })
  return (<>
    <FinalReport placementId={placementId} />
    <section className={styles.panel} aria-labelledby="tai-lieu-rail">
      <h2 id="tai-lieu-rail" className={styles.panelTitle}>Tài liệu liên quan</h2>
      {docs.isPending && <Skeleton width="70%" />}
      {docs.isError && <BlockError message="Không tải được tài liệu." onRetry={() => docs.refetch()} />}
      {docs.data && (docs.data.items.length === 0 ? <p className={styles.meta}>Chưa có tài liệu.</p> : (
        <ul className={styles.fileList}>
          {docs.data.items.map((d) => (
            <li key={d.id}><a href={fileUrl(d.file.id)} download aria-label={`Tải xuống ${d.title}`}>{d.title}</a><span className={styles.meta}> · {d.file.name}</span></li>
          ))}
        </ul>
      ))}
    </section>
  </>)
}

function CommentThread({ update, onAdded }) {
  const client = useQueryClient()
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(event) {
    event.preventDefault()
    if (!text.trim()) { setError('Vui lòng nhập nhận xét.'); return }
    if (text.trim().length > 2000) { setError('Nhận xét tối đa 2.000 ký tự.'); return }
    setBusy(true)
    try {
      const result = await addComment(update.id, text.trim())
      client.setQueryData(['progress', 'detail', String(update.id)], result)
      await client.invalidateQueries({ queryKey: ['progress'], refetchType: 'none' })
      await client.invalidateQueries({ queryKey: ['progress', 'awaiting'] })
      setText('')
      setError('')
      onAdded()
    } catch (failure) {
      setError(failure instanceof ApiError ? (failure.fieldErrors[0]?.message ?? failure.message) : vi.errors.network)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className={styles.section} aria-labelledby="nhan-xet">
      <h2 id="nhan-xet" className={styles.sectionTitle}>Nhận xét</h2>
      {update.comments.length === 0 ? <p className={styles.meta}>Chưa có nhận xét.</p> : (
        <ol className={styles.thread} aria-live="polite" aria-label="Danh sách nhận xét">
          {update.comments.map((c) => (
            <li key={c.id} className={styles.comment}>
              <p className={styles.meta}><strong className={styles.author}>{c.author}</strong> · <span className="num">{formatDateTime(c.createdAt)}</span></p>
              <p className={styles.body}>{c.text}</p>
            </li>
          ))}
        </ol>
      )}
      {update.canComment && (
        <form noValidate onSubmit={submit} className={styles.composer}>
          <TextArea id="nhan-xet-moi" label="Nhận xét của giảng viên" required value={text} maxLength={2000} error={error} disabled={busy}
            onChange={(e) => { setText(e.target.value); setError('') }} />
          <div className={styles.formActions}>
            <Button type="submit" variant="primary" busy={busy} busyLabel="Đang gửi…">Gửi nhận xét</Button>
          </div>
        </form>
      )}
    </section>
  )
}

/** L-01 "Báo cáo chờ nhận xét" (DECISION_LOG L-01, FR-43): up to 5 updates this Lecturer has not commented yet. */
export function AwaitingCommentPanel() {
  const query = useQuery({ queryKey: ['progress', 'awaiting'], queryFn: awaitingComment })
  const rows = query.data ?? []
  return (
    <section className={styles.panel} aria-labelledby="bao-cao-cho-nhan-xet">
      <h2 id="bao-cao-cho-nhan-xet" className={styles.panelTitle}>Báo cáo chờ nhận xét {query.data && <span className={`${styles.meta} num`}>· {rows.length}</span>}</h2>
      {query.isPending && <Skeleton width="80%" />}
      {query.isError && <BlockError message="Không tải được báo cáo chờ nhận xét." onRetry={() => query.refetch()} />}
      {query.data && rows.length === 0 && <p className={styles.meta}>Không có báo cáo nào chờ nhận xét.</p>}
      {rows.length > 0 && (
        <ul className={styles.awaiting}>
          {rows.slice(0, 5).map((r) => (
            <li key={r.id}>
              <Link to={`/thuc-tap/${r.placementId}/bao-cao/${r.weekNumber}`}>{r.studentName} · Tuần {r.weekNumber}</Link>
              <span className={styles.meta}> · nộp <span className="num">{formatDateTime(r.submittedAt)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/** L-02 → "Báo cáo": the assigned Lecturer's list of one placement's weekly updates, each opening X-05 (FR-42). */
export function LecturerProgressPage() {
  const { id } = useParams()
  const placement = useQuery({ queryKey: ['placements', 'detail', id], queryFn: () => getPlacement(id) })
  const inDossier = useInDossier()
  if (placement.isError && placement.error?.status === 404) return <ErrorPage code="404" />
  if (placement.isError) return <BlockError message="Không tải được thực tập." onRetry={() => placement.refetch()} />
  if (!placement.data) return <div aria-busy="true"><Skeleton height={32} width="60%" /></div>
  const p = placement.data
  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/gv/sinh-vien', label: 'Sinh viên hướng dẫn' }]} current="Báo cáo tiến độ" />
      <PageHeader title={inDossier ? 'Báo cáo tiến độ' : `Báo cáo tiến độ · ${p.student.fullName}`}
        subline={inDossier ? undefined : <span><span className="num">{p.student.studentCode ?? '—'} · {p.code}</span> · {p.company.name}</span>} />
      <FinalReport placementId={p.id} /><ProgressTab placementId={p.id} />
    </div>
  )
}
