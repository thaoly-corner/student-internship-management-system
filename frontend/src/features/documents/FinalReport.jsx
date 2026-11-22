import { useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, Clock3, Download, FileText, UploadCloud } from 'lucide-react'
import { listFinalReports, submitFinalReport } from '../../api/finalReports.js'
import { fileUrl } from '../../api/documents.js'
import { ApiError } from '../../api/http.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice.jsx'
import { TextField } from '../../components/TextField.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { checkFile, FILE_ACCEPT } from '../../lib/files.js'
import { formatDateTime, formatFileSize } from '../../lib/format.js'
import { vi } from '../../strings/vi.js'
import styles from './finalReport.module.css'

export function FinalReport({ placementId, student = false }) {
  const query = useQuery({ queryKey: ['final-reports', Number(placementId)], queryFn: () => listFinalReports(placementId) })
  const replacementInput = useRef(null)
  const [file, setFile] = useState(null)
  const [fileName, setFileName] = useState('')
  const [nameError, setNameError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [progress, setProgress] = useState(null)
  const [confirming, setConfirming] = useState(false)
  const [dragging, setDragging] = useState(false)
  const current = query.data?.items[0]
  const busy = progress !== null

  async function send() {
    setProgress(0)
    setNotice('')
    try {
      const extension = file.name.slice(file.name.lastIndexOf('.'))
      const renamed = new File([file], `${fileName.trim()}${extension}`, { type: file.type, lastModified: file.lastModified })
      await submitFinalReport(placementId, renamed, setProgress)
      setFile(null)
      setFileName('')
      setNameError('')
      setError('')
      setConfirming(false)
      setNotice('Đã nộp báo cáo cuối kỳ.')
      await query.refetch()
    } catch (failure) {
      setError(failure instanceof ApiError ? (failure.fieldErrors[0]?.message ?? failure.message) : vi.errors.network)
      setConfirming(false)
      await query.refetch()
    } finally { setProgress(null) }
  }
  function chooseFile(next) {
    setFile(next)
    setFileName(next ? next.name.slice(0, Math.max(0, next.name.lastIndexOf('.'))) : '')
    setNameError('')
    setError(next ? (checkFile(next) ?? '') : '')
    setNotice('')
  }
  function dropFile(event) {
    event.preventDefault()
    setDragging(false)
    if (busy) return
    const files = event.dataTransfer.files
    if (files.length !== 1) {
      setFile(null)
      setFileName('')
      setNameError('')
      setError('Vui lòng chọn một tệp báo cáo.')
      return
    }
    chooseFile(files[0])
  }
  function submit(event) {
    event.preventDefault()
    const problem = checkFile(file)
    if (problem) { setError(problem); return }
    const name = fileName.trim()
    const extension = file.name.slice(file.name.lastIndexOf('.'))
    if (!name || name === '.' || name === '..') { setNameError('Vui lòng nhập tên tệp.'); return }
    if ((/[\\/]/.test(name) || [...name].some((char) => char.charCodeAt(0) < 32))) { setNameError('Tên tệp không được chứa dấu /, dấu \\ hoặc ký tự điều khiển.'); return }
    if (`${name}${extension}`.length > 255) { setNameError('Tên tệp tối đa 255 ký tự, bao gồm phần mở rộng.'); return }
    setNameError('')
    setError('')
    if (current) setConfirming(true)
    else send()
  }

  return (
    <section className={`${styles.section} ${student ? '' : styles.compact}`} aria-labelledby={`final-report-${placementId}`}>
      <div className={styles.heading}>
        <div>
          <h2 className={styles.title} id={`final-report-${placementId}`}>Báo cáo cuối kỳ</h2>
          {student && <p className={styles.intro}>Theo dõi bản đã nộp và cập nhật báo cáo của bạn.</p>}
        </div>
        {query.data && <span className={`${styles.status} ${current ? styles.submitted : styles.waiting}`}>
          {current ? <CheckCircle2 size={15} aria-hidden="true" /> : <Clock3 size={15} aria-hidden="true" />}
          {current ? 'Đã nộp' : 'Chưa nộp'}
        </span>}
      </div>
      {query.isPending && <div aria-busy="true"><Skeleton width="70%" /></div>}
      {query.isError && <BlockError message="Không tải được báo cáo cuối kỳ." onRetry={() => query.refetch()} />}
      {query.data && <>
        {notice && <Notice tone="success">{notice}</Notice>}
        {current ? (
          <div className={styles.current}>
            <span className={styles.fileIcon}><FileText size={21} aria-hidden="true" /></span>
            <div className={styles.fileDetails}>
              <p className={styles.eyebrow}>Bản hiện tại <span className={styles.version}>v{current.version}</span></p>
              <p className={styles.fileName}>{current.file.name}</p>
              <p className={styles.meta}>Nộp {formatDateTime(current.submittedAt)} · {formatFileSize(current.file.sizeBytes)}</p>
            </div>
            <a className={styles.download} href={fileUrl(current.file.id)} download><Download size={16} aria-hidden="true" /> Tải xuống</a>
          </div>
        ) : (
          <div className={styles.empty}>
            <span className={styles.fileIcon}><FileText size={21} aria-hidden="true" /></span>
            <div><p className={styles.emptyTitle}>Chưa nộp báo cáo cuối kỳ.</p>
              <p className={styles.meta}>{student ? 'Chọn tệp bên dưới để nộp báo cáo đầu tiên.' : 'Sinh viên chưa nộp báo cáo.'}</p></div>
          </div>
        )}
        {student && <section className={styles.submissionInfo} aria-labelledby={`submission-info-${placementId}`}>
          <h3 id={`submission-info-${placementId}`}>Thông tin bài nộp</h3>
          <dl className={styles.infoList}>
            <div className={styles.infoRow}><dt>Trạng thái bài nộp</dt><dd>{current ? 'Đã nộp' : 'Chưa nộp báo cáo'}</dd></div>
            <div className={styles.infoRow}><dt>Phiên bản hiện tại</dt><dd>
              {current ? <div className={styles.versionDetails}>
                <strong>v{current.version}</strong>
                <details className={styles.history}>
                  <summary>Xem lịch sử phiên bản ({query.data.items.length})</summary>
                  <ol className={styles.historyList}>
                    {query.data.items.map((item) => <li key={item.id} className={styles.historyRow}>
                      <span className={styles.historyVersion}>v{item.version}</span>
                      <span className={styles.historyFile}><span>{item.file.name}</span>{item.id === current.id && <span className={styles.currentLabel} role="img" aria-label="Phiên bản hiện tại" title="Phiên bản hiện tại" />}</span>
                      <time className={styles.historyDate} dateTime={item.submittedAt}>{formatDateTime(item.submittedAt)}</time>
                    </li>)}
                  </ol>
                </details>
              </div> : 'Chưa có'}
            </dd></div>
            <div className={styles.infoRow}><dt>Trạng thái chấm điểm</dt><dd>Chưa có thông tin chấm điểm</dd></div>
            <div className={styles.infoRow}><dt>Thời gian còn lại</dt><dd>Chưa có thông tin hạn nộp</dd></div>
            <div className={styles.infoRow}><dt>Nộp lần gần nhất</dt><dd>{current ? formatDateTime(current.submittedAt) : 'Chưa có'}</dd></div>
            <div className={styles.infoRow}><dt>Nhận xét</dt><dd><details className={styles.comments}><summary>Xem nhận xét (—)</summary><p>Chưa có thông tin nhận xét</p></details></dd></div>
          </dl>
        </section>}
        {student && !query.data.canManage && <p className={styles.readOnly}>Thực tập đã kết thúc; không thể nộp báo cáo.</p>}
        {student && query.data.canManage && (
          <form className={styles.form} onSubmit={submit} noValidate>
            <div className={styles.formHeading}>
              <h3>Tải lên báo cáo</h3>
            </div>
            {error && <Notice tone="error">{error}</Notice>}
            <div className={styles.formControls}>
              <div className={`${styles.dropZone} ${file ? styles.hasFile : ''} ${dragging ? styles.dragging : ''} ${busy ? styles.dropDisabled : ''}`}
                role="group" aria-label="Khu vực chọn hoặc kéo thả tệp báo cáo"
                onClick={(event) => {
                  if (!file && !busy && !event.target.closest('button, input'))
                    event.currentTarget.querySelector('input[type="file"]')?.click()
                }}
                onDragOver={(event) => { event.preventDefault(); if (!busy) setDragging(true) }}
                onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragging(false) }}
                onDrop={dropFile}>
                {file ? (
                  <div className={styles.selected}>
                    <span className={styles.fileIcon}><FileText size={21} aria-hidden="true" /></span>
                    <div className={styles.selectedDetails}>
                      <p className={styles.selectedLabel}>Tệp đã chọn</p>
                      <p className={styles.fileName}>{file.name}</p>
                      <p className={styles.meta}>{formatFileSize(file.size)} · Chưa nộp</p>
                      {busy && <progress className={styles.selectedProgress} max={1} value={progress}
                        aria-label={`Đang tải lên ${file.name}`} aria-valuetext={`${Math.round(progress * 100)}%`} />}
                    </div>
                    {!busy && <div className={styles.selectedActions}>
                      <Button onClick={() => replacementInput.current?.click()}>Đổi tệp</Button>
                      <Button variant="tertiary" onClick={() => chooseFile(null)}>Bỏ chọn</Button>
                    </div>}
                    <input ref={replacementInput} type="file" accept={FILE_ACCEPT} className="visually-hidden"
                      tabIndex={-1} aria-hidden="true" disabled={busy} data-file-input="bao-cao-cuoi-ky-tep-thay"
                      onChange={(event) => { chooseFile(event.target.files?.[0] ?? null); event.target.value = '' }} />
                  </div>
                ) : <>
                  <UploadCloud className={styles.uploadIcon} size={24} aria-hidden="true" />
                  <p className={styles.dropTitle}>Kéo và thả tệp vào đây</p>
                  <p className={styles.dropHint}>hoặc chọn tệp từ thiết bị của bạn</p>
                  <p id="bao-cao-tep-huong-dan" className={styles.dropConstraint}>PDF hoặc DOCX, tối đa 10 MB</p>
                  <button type="button" className={styles.dropTrigger} aria-label="Chọn tệp báo cáo"
                    aria-describedby="bao-cao-tep-huong-dan" disabled={busy}
                    onClick={(event) => event.currentTarget.nextElementSibling?.click()} />
                  <input type="file" accept={FILE_ACCEPT} className="visually-hidden" tabIndex={-1} aria-hidden="true"
                    data-file-input="bao-cao-cuoi-ky-tep" disabled={busy}
                    onChange={(event) => { chooseFile(event.target.files?.[0] ?? null); event.target.value = '' }} />
                </>}
              </div>
              <div className={styles.nameField}>
                <TextField id="bao-cao-ten-tep" label="Tên tệp khi nộp" required value={fileName} maxLength={255}
                  disabled={busy || !file} error={nameError}
                  help={file ? `Phần mở rộng ${file.name.slice(file.name.lastIndexOf('.'))} sẽ được giữ nguyên.` : 'Chọn tệp trước, sau đó bạn có thể sửa tên tệp.'}
                  onChange={(event) => { setFileName(event.target.value); setNameError('') }} />
              </div>
              <div className={styles.formActions}>
                <Button type="submit" variant="primary" busy={busy} busyLabel="Đang nộp…">{current ? 'Nộp lại báo cáo' : 'Nộp báo cáo'}</Button>
              </div>
            </div>
          </form>
        )}
        <ConfirmDialog open={confirming} title="Nộp lại báo cáo cuối kỳ?" confirmLabel="Nộp lại" busyLabel="Đang nộp…" onClose={() => setConfirming(false)} onConfirm={send}>
          Bản mới sẽ trở thành bản hiện tại; lịch sử phiên bản vẫn được giữ lại.
        </ConfirmDialog>
      </>}
    </section>
  )
}
