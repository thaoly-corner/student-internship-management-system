import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { FileText, UploadCloud } from 'lucide-react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { listPlacements } from '../../api/placements.js'
import { deleteDocument, fileUrl, listDocuments, uploadDocument } from '../../api/documents.js'
import { ApiError } from '../../api/http.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { DataTable } from '../../components/DataTable.jsx'
import { ErrorSummary } from '../../components/ErrorSummary.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, EmptyState, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { TextField } from '../../components/TextField.jsx'
import { checkFile, FILE_ACCEPT } from '../../lib/files.js'
import { formatDateTime, formatFileSize } from '../../lib/format.js'
import { useUnsavedGuard } from '../../lib/useUnsavedGuard.jsx'
import { vi } from '../../strings/vi.js'
import styles from './documents.module.css'
import uploadStyles from './finalReport.module.css'
import { FinalReport } from './FinalReport.jsx'

const TITLE_MAX = 200
const FIELD_IDS = { documentTitle: 'tai-lieu-tieu-de', file: 'tai-lieu-tep' }

/** The Student's placement in an Open term: the active one, or else the latest (for example a cancelled one). */
export function pickOwnPlacement(items = []) {
  return items.find((p) => p.status === 'APPROVED' || p.status === 'IN_PROGRESS') ?? items[0] ?? null
}

/**
 * S-08 Tài liệu và báo cáo cuối kỳ: related documents and separately versioned final reports.
 */
export function DocumentsPage() {
  const placements = useQuery({ queryKey: ['placements', 'own'], queryFn: () => listPlacements({ size: 20 }) })
  const placement = pickOwnPlacement(placements.data?.items)

  return (
    <div className={styles.page}>
      <PageHeader title="Báo cáo cuối kỳ và tài liệu liên quan"
        subline={placement ? <span>{placement.posting.name} · {placement.company.name} · {placement.term.name}</span> : undefined} />
      {placements.isPending && <div aria-busy="true"><Skeleton height={20} width="40%" /></div>}
      {placements.isError && <BlockError message="Không tải được thông tin thực tập." onRetry={() => placements.refetch()} />}
      {placements.isSuccess && !placement && (
        <EmptyState action={<Link to="/sv/don">Xem đơn ứng tuyển của tôi</Link>}>
          Bạn chưa có thực tập được duyệt trong kỳ đang mở.
        </EmptyState>
      )}
      {placement && <><FinalReport placementId={placement.id} student /><RelatedDocuments placement={placement} /></>}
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
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="tai-lieu-lien-quan" className={styles.sectionTitle}>Tài liệu liên quan</h2>
          <p className={styles.sectionIntro}>Lưu các giấy tờ liên quan đến kỳ thực tập của bạn.</p>
        </div>
        {documents.data && <span className={styles.count}>{documents.data.items.length} tài liệu</span>}
      </div>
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
      <div className={styles.listHeading}>
        <h3>Danh sách tài liệu</h3>
      </div>
      <DataTable
        caption="Tài liệu liên quan"
        columns={columns}
        rows={documents.data?.items}
        rowKey={(d) => d.id}
        loading={documents.isPending}
        error={documents.isError ? 'Không tải được danh sách tài liệu.' : undefined}
        onRetry={() => documents.refetch()}
        emptyMessage="Chưa có tài liệu nào."
        emptyAlign="center"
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
  const [dragging, setDragging] = useState(false)
  const replacementInput = useRef(null)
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

  function dropFile(event) {
    event.preventDefault()
    setDragging(false)
    if (busy) return
    const files = event.dataTransfer.files
    if (files.length !== 1) {
      setFile(null)
      setErrors((previous) => ({ ...previous, file: 'Vui lòng chọn một tệp tài liệu.' }))
      return
    }
    choose(files[0])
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
        placeholder="Ví dụ: Hợp đồng thực tập"
        error={errors.documentTitle} disabled={busy}
        onChange={(e) => { setTitle(e.target.value); setErrors((x) => { const r = { ...x }; delete r.documentTitle; return r }) }} />
      <div className={`${uploadStyles.dropZone} ${file && !errors.file ? uploadStyles.hasFile : ''} ${dragging ? uploadStyles.dragging : ''} ${busy ? uploadStyles.dropDisabled : ''}`}
        role="group" aria-label="Khu vực chọn hoặc kéo thả tệp tài liệu"
        onClick={(event) => {
          if (!file && !busy && !event.target.closest('button, input'))
            event.currentTarget.querySelector('input[type="file"]')?.click()
        }}
        onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true) }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
        onDrop={dropFile}>
        {file && !errors.file ? (
          <ul className={uploadStyles.selectedList} aria-label="Tệp đã chọn"><li className={uploadStyles.selected}>
            <span className={uploadStyles.fileIcon}><FileText size={21} aria-hidden="true" /></span>
            <div className={uploadStyles.selectedDetails}>
              <p className={uploadStyles.selectedLabel}>Tệp đã chọn</p>
              <p className={uploadStyles.fileName}>{file.name}</p>
              <p className={uploadStyles.meta}>{formatFileSize(file.size)} · Chưa tải lên</p>
              {busy && <progress className={uploadStyles.selectedProgress} max={1} value={progress}
                aria-label={`Đang tải lên ${file.name}`} aria-valuetext={`${Math.round(progress * 100)}%`} />}
            </div>
            {!busy && <div className={uploadStyles.selectedActions}>
              <Button onClick={() => replacementInput.current?.click()}>Đổi tệp</Button>
              <Button variant="tertiary" onClick={() => choose(null)}>Bỏ chọn</Button>
            </div>}
            <input ref={replacementInput} type="file" accept={FILE_ACCEPT} className="visually-hidden" tabIndex={-1}
              aria-hidden="true" disabled={busy} data-file-input="tai-lieu-tep-thay"
              onChange={(event) => { choose(event.target.files?.[0] ?? null); event.target.value = '' }} />
          </li></ul>
        ) : <>
          <UploadCloud className={uploadStyles.uploadIcon} size={24} aria-hidden="true" />
          <p className={uploadStyles.dropTitle}>Kéo và thả tệp vào đây</p>
          <p className={uploadStyles.dropHint}>hoặc chọn tệp từ thiết bị của bạn</p>
          <p id="tai-lieu-tep-constraint" className={uploadStyles.dropConstraint}>PDF hoặc DOCX, tối đa 10 MB</p>
          <button type="button" id={FIELD_IDS.file} className={uploadStyles.dropTrigger} aria-label="Tệp đính kèm — chọn tệp"
            aria-describedby={errors.file ? 'tai-lieu-tep-constraint tai-lieu-tep-error' : 'tai-lieu-tep-constraint'}
            aria-invalid={Boolean(errors.file) || undefined} disabled={busy}
            onClick={(event) => event.currentTarget.nextElementSibling?.click()} />
          <input type="file" accept={FILE_ACCEPT} className="visually-hidden" tabIndex={-1} aria-hidden="true"
            data-file-input={FIELD_IDS.file} disabled={busy}
            onChange={(event) => { choose(event.target.files?.[0] ?? null); event.target.value = '' }} />
          {errors.file && <p id="tai-lieu-tep-error" className={uploadStyles.dropError}>{errors.file}</p>}
        </>}
      </div>
      <div className={styles.formActions}>
        <Button type="submit" variant="primary" busy={busy} busyLabel="Đang tải lên…">Tải lên</Button>
      </div>
      {leave}
    </form>
  )
}
