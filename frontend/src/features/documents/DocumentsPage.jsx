import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listPlacements } from '../../api/placements.js'
import { deleteDocument, fileUrl, listDocuments, uploadDocument } from '../../api/documents.js'
import { ApiError } from '../../api/http.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { FileField } from '../../components/FileField.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, EmptyState, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { TextField } from '../../components/TextField.jsx'
import { checkFile } from '../../lib/files.js'
import { formatDateTime, formatFileSize } from '../../lib/format.js'
import { useUnsavedGuard } from '../../lib/useUnsavedGuard.jsx'
import { vi } from '../../strings/vi.js'
import styles from './documents.module.css'

const TITLE_MAX = 200
const FIELD_IDS = { documentTitle: 'tai-lieu-tieu-de', file: 'tai-lieu-tep' }

/** The Student's placement in an Open term: the active one, or else the latest (for example a cancelled one). */
export function pickOwnPlacement(items = []) {
  return items.find((p) => p.status === 'APPROVED' || p.status === 'IN_PROGRESS') ?? items[0] ?? null
}

/**
 * S-08 Tài liệu và báo cáo cuối kỳ, I3 part: "Tài liệu liên quan" (FR-45, FR-44, PA-30). The final-report section
 * is I4 (FR-47, FR-48) and is not rendered until then (PAGE-LAYOUTS: no placeholder).
 */
export function DocumentsPage() {
  const placements = useQuery({ queryKey: ['placements', 'own'], queryFn: () => listPlacements({ size: 20 }) })
  const placement = pickOwnPlacement(placements.data?.items)

  return (
    <div className={styles.page}>
      <PageHeader title="Tài liệu và báo cáo cuối kỳ"
        subline={placement ? <span>{placement.posting.name} · {placement.company.name} · {placement.term.name}</span> : undefined} />
      {placements.isPending && <div aria-busy="true"><Skeleton height={20} width="40%" /></div>}
      {placements.isError && <BlockError message="Không tải được thông tin thực tập." onRetry={() => placements.refetch()} />}
      {placements.isSuccess && !placement && (
        <EmptyState action={<Link to="/sv/don">Xem đơn ứng tuyển của tôi</Link>}>
          Bạn chưa có thực tập được duyệt trong kỳ đang mở.
        </EmptyState>
      )}
      {placement && <RelatedDocuments placement={placement} />}
    </div>
  )
}

function RelatedDocuments({ placement }) {
  const client = useQueryClient()
  const key = ['documents', placement.id]
  const documents = useQuery({ queryKey: key, queryFn: () => listDocuments(placement.id) })
  const [notice, setNotice] = useState('')
  const [deleting, setDeleting] = useState(null)
  const canManage = documents.data?.canManage === true

  async function confirmDelete() {
    const target = deleting
    try {
      await deleteDocument(target.id)
    } catch (error) {
      await documents.refetch() // e.g. the placement was cancelled meanwhile: the list turns read-only
      throw error
    }
    await client.invalidateQueries({ queryKey: key })
    setDeleting(null)
    setNotice(`Đã xóa tài liệu “${target.title}”.`)
  }

  const columns = [
    { key: 'title', header: 'Tiêu đề', render: (d) => <span className={styles.titleCell}>{d.title}</span> },
    {
      key: 'file', header: 'Tệp', render: (d) => (
        <span className={styles.fileCell}>
          <span className={styles.fileName}>{d.file.name}</span>
          <span className={`${styles.sub} num`}>{formatFileSize(d.file.sizeBytes)}</span>
        </span>
      ),
    },
    { key: 'uploaded', header: 'Ngày tải lên', numeric: true, render: (d) => formatDateTime(d.uploadedAt) },
    {
      key: 'actions', header: 'Thao tác', align: 'end', render: (d) => (
        <span className={styles.rowActions}>
          <a href={fileUrl(d.file.id)} download className={styles.download} aria-label={`Tải xuống ${d.title}`}>Tải xuống</a>
          {canManage && (
            <Button variant="tertiary" onClick={() => { setNotice(''); setDeleting(d) }} aria-label={`Xóa ${d.title}`}>Xóa</Button>
          )}
        </span>
      ),
    },
  ]

  return (
    <section className={styles.section} aria-labelledby="tai-lieu-lien-quan">
      <h2 id="tai-lieu-lien-quan" className={styles.sectionTitle}>Tài liệu liên quan</h2>
      {notice && <Notice tone="success">{notice}</Notice>}
      {documents.isSuccess && !canManage && (
        <ReadOnlyBanner>
          {placement.status === 'CANCELLED' ? 'Thực tập đã hủy' : 'Thực tập đã hoàn thành'} · chỉ xem, không thể tải lên hay xóa tài liệu.
        </ReadOnlyBanner>
      )}
      {canManage && (
        <UploadForm placementId={placement.id} onUploaded={async (doc) => {
          await client.invalidateQueries({ queryKey: key })
          setNotice(`Đã tải lên tài liệu “${doc.title}”.`)
        }} onStarted={() => setNotice('')} onRefusedReadOnly={() => documents.refetch()} />
      )}
      <DataTable
        caption="Tài liệu liên quan"
        columns={columns}
        rows={documents.data?.items}
        rowKey={(d) => d.id}
        loading={documents.isPending}
        error={documents.isError ? 'Không tải được danh sách tài liệu.' : undefined}
        onRetry={() => documents.refetch()}
        emptyMessage="Chưa có tài liệu nào."
      />
      <ConfirmDialog open={Boolean(deleting)} title={deleting ? `Xóa tài liệu “${deleting.title}”?` : ''}
        confirmLabel="Xóa tài liệu" busyLabel="Đang xóa…" danger onConfirm={confirmDelete} onClose={() => setDeleting(null)}>
        Tài liệu và tệp đính kèm sẽ bị xóa vĩnh viễn, không thể khôi phục.
      </ConfirmDialog>
    </section>
  )
}

function UploadForm({ placementId, onUploaded, onStarted, onRefusedReadOnly }) {
  const [title, setTitle] = useState('')
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [progress, setProgress] = useState(null)
  const [attempt, setAttempt] = useState(0) // the ErrorSummary belongs to a failed submit, not to typing
  const summary = useRef(null)
  const busy = progress !== null
  const leave = useUnsavedGuard(Boolean(title.trim() || file) && !busy, vi.common.leaveDialog)

  useEffect(() => { if (attempt) summary.current?.focus() }, [attempt])

  function choose(next) {
    setFile(next)
    setErrors((e) => {
      const rest = { ...e }
      delete rest.file
      const problem = next ? checkFile(next) : null
      return problem ? { ...rest, file: problem } : rest
    })
  }

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    const invalid = {}
    if (!title.trim()) invalid.documentTitle = 'Vui lòng nhập tiêu đề tài liệu.'
    else if (title.trim().length > TITLE_MAX) invalid.documentTitle = 'Tiêu đề tài liệu tối đa 200 ký tự.'
    const fileProblem = checkFile(file)
    if (fileProblem) invalid.file = fileProblem
    setErrors(invalid)
    if (Object.keys(invalid).length) { setAttempt((n) => n + 1); return }
    onStarted()
    setProgress(0)
    try {
      const doc = await uploadDocument(placementId, { title: title.trim(), file }, setProgress)
      setTitle('')
      setFile(null)
      setErrors({})
      setAttempt(0)
      await onUploaded(doc)
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors.length) {
        setErrors(Object.fromEntries(failure.fieldErrors.map((e) => [e.field, e.message])))
      } else {
        setMessage(failure instanceof ApiError ? failure.message : vi.errors.network)
        if (failure instanceof ApiError && failure.code === 'DOCUMENTS_READ_ONLY') onRefusedReadOnly()
      }
      setAttempt((n) => n + 1)
    } finally {
      setProgress(null)
    }
  }

  const errorList = [
    ...Object.entries(errors).map(([key, value]) => ({ fieldId: FIELD_IDS[key], message: value })),
    ...(message ? [{ message }] : []),
  ]

  return (
    <form noValidate onSubmit={submit} className={styles.form} aria-labelledby="tai-len-tai-lieu">
      <h3 id="tai-len-tai-lieu" className={styles.formTitle}>Tải lên tài liệu</h3>
      {attempt > 0 && errorList.length > 0 && (
        <ErrorSummary ref={summary} errors={errorList}
          title={errorList.length === 1 && message ? 'Chưa tải lên được.' : `Chưa tải lên được. Vui lòng sửa ${errorList.length} lỗi:`} />
      )}
      <TextField id={FIELD_IDS.documentTitle} label="Tiêu đề" required value={title} maxLength={TITLE_MAX}
        error={errors.documentTitle} disabled={busy}
        onChange={(e) => { setTitle(e.target.value); setErrors((x) => { const r = { ...x }; delete r.documentTitle; return r }) }} />
      <FileField id={FIELD_IDS.file} label="Tệp đính kèm" required file={file} onChange={choose}
        error={errors.file} progress={progress} disabled={busy} />
      <div className={styles.formActions}>
        <Button type="submit" variant="primary" busy={busy} busyLabel="Đang tải lên…">Tải lên</Button>
      </div>
      {leave}
    </form>
  )
}
