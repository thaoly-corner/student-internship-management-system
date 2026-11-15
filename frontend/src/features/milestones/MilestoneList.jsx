import { useState } from 'react'
import { ApiError } from '../../api/http.js'
import { completeMilestone, editMilestone, removeMilestone } from '../../api/milestones.js'
import { fileUrl } from '../../api/documents.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { DateField } from '../../components/DateField.jsx'
import { FileField } from '../../components/FileField.jsx'
import { StatusPill, FlagChip } from '../../components/StatusPill.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { TextField } from '../../components/TextField.jsx'
import { checkFile } from '../../lib/files.js'
import { formatDate, formatDateTime, formatFileSize } from '../../lib/format.js'
import { vi } from '../../strings/vi.js'
import { BLOCKED_REASON, MILESTONE_STATUS, checkMilestone } from './milestoneRules.js'
import styles from './milestones.module.css'

/**
 * COMPONENT-INVENTORY MilestoneList (S-06, L-03): title, due date, status and the Quá hạn flag (FR-39), the
 * completion record with its evidence (PA-29). `listing` is the server's answer ({ items, canComplete,
 * completeBlocked, canEdit }); this component only renders what it allows.
 * Student: "Đánh dấu hoàn thành" opens an inline evidence form (FR-38). Lecturer: Sửa / Xóa on Open rows (FR-37).
 * @param {{ listing: { items: object[], canComplete: boolean, completeBlocked: string|null, canEdit: boolean },
 *           onChanged: (message: string) => Promise<void>|void, onStale: () => void }} props
 */
export function MilestoneList({ listing, onChanged, onStale }) {
  const [open, setOpen] = useState(null) // id of the row whose inline form is expanded
  const [removing, setRemoving] = useState(null)
  const blockedId = 'moc-ly-do-khoa'
  // BR8: without a Lecturer each completion action stays visible but disabled with its reason (PAGE-LAYOUTS S-06).
  // A Completed or Cancelled placement is simply read-only, so no action is shown at all.
  const lecturerMissing = listing.completeBlocked === 'LECTURER_REQUIRED'

  async function confirmRemove() {
    try {
      await removeMilestone(removing)
    } catch (error) {
      onStale()
      throw error
    }
    const title = removing.title
    setRemoving(null)
    await onChanged(`Đã xóa mốc công việc “${title}”.`)
  }

  if (listing.items.length === 0) return <p className={styles.empty}>Chưa có mốc công việc nào.</p>

  return (
    <>
      {lecturerMissing && (
        <p id={blockedId} className={styles.blockedReason}>{BLOCKED_REASON[listing.completeBlocked]}: chưa thể đánh dấu hoàn thành.</p>
      )}
      <ol className={styles.list} aria-label="Mốc công việc">
        {listing.items.map((m) => {
          const status = MILESTONE_STATUS[m.status]
          const formId = `moc-${m.id}-form`
          const expanded = open === m.id
          return (
            <li key={m.id} className={`${styles.item} ${m.overdue ? styles.overdue : ''}`}>
              <div className={styles.head}>
                <h3 className={styles.title}>{m.title}</h3>
                <span className={styles.flags}>
                  <StatusPill tone={status.tone}>{status.label}</StatusPill>
                  {m.overdue && <FlagChip tone="negative">Quá hạn</FlagChip>}
                </span>
              </div>
              <p className={styles.meta}>Hạn <span className="num">{formatDate(m.dueDate)}</span></p>
              {m.description && <p className={styles.description}>{m.description}</p>}
              {m.status === 'COMPLETED' && <Evidence milestone={m} />}

              {m.status === 'OPEN' && (listing.canComplete || lecturerMissing) && !expanded && (
                <div className={styles.actions}>
                  <Button onClick={() => setOpen(m.id)} disabled={!listing.canComplete} aria-expanded={false}
                    aria-controls={formId} reasonId={lecturerMissing ? blockedId : undefined}>
                    Đánh dấu hoàn thành
                  </Button>
                </div>
              )}
              {m.status === 'OPEN' && listing.canEdit && !expanded && (
                <div className={styles.actions}>
                  <Button variant="tertiary" onClick={() => setOpen(m.id)} aria-expanded={false} aria-controls={formId}
                    aria-label={`Sửa ${m.title}`}>Sửa</Button>
                  <Button variant="tertiary" onClick={() => setRemoving(m)} aria-label={`Xóa ${m.title}`}>Xóa</Button>
                </div>
              )}
              {expanded && listing.canComplete && (
                <CompleteForm id={formId} milestone={m} onCancel={() => setOpen(null)} onStale={onStale}
                  onDone={async () => { setOpen(null); await onChanged(`Đã đánh dấu hoàn thành “${m.title}”.`) }} />
              )}
              {expanded && listing.canEdit && (
                <MilestoneForm id={formId} milestone={m} submitLabel="Lưu mốc công việc" onCancel={() => setOpen(null)}
                  onStale={onStale} save={(body) => editMilestone(m, body)}
                  onDone={async () => { setOpen(null); await onChanged('Đã cập nhật mốc công việc.') }} />
              )}
            </li>
          )
        })}
      </ol>
      <ConfirmDialog open={Boolean(removing)} title={removing ? `Xóa mốc công việc “${removing.title}”?` : ''}
        confirmLabel="Xóa mốc công việc" busyLabel="Đang xóa…" danger onConfirm={confirmRemove} onClose={() => setRemoving(null)}>
        Mốc công việc sẽ bị xóa khỏi thực tập này. Mẫu mốc công việc và các thực tập khác không thay đổi.
      </ConfirmDialog>
    </>
  )
}

function Evidence({ milestone: m }) {
  return (
    <div className={styles.evidence}>
      <p className={styles.meta}>
        Hoàn thành <span className="num">{formatDateTime(m.completedAt)}</span>{m.completedBy ? ` · ${m.completedBy}` : ''}
      </p>
      {m.evidenceText && <p className={styles.evidenceText}><span className={styles.evidenceLabel}>Minh chứng: </span>{m.evidenceText}</p>}
      {m.evidenceFile && (
        <p className={styles.meta}>
          <a href={fileUrl(m.evidenceFile.id)} download aria-label={`Tải xuống minh chứng ${m.evidenceFile.name}`}>{m.evidenceFile.name}</a>
          {' · '}<span className="num">{formatFileSize(m.evidenceFile.sizeBytes)}</span>
        </p>
      )}
      {!m.evidenceText && !m.evidenceFile && <p className={styles.meta}>Không có minh chứng.</p>}
    </div>
  )
}

function CompleteForm({ id, milestone, onCancel, onDone, onStale }) {
  const [text, setText] = useState('')
  const [file, setFile] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [progress, setProgress] = useState(null)
  const busy = progress !== null

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    const invalid = {}
    if (text.trim().length > 2000) invalid.evidenceText = 'Minh chứng tối đa 2.000 ký tự.'
    if (file) { const problem = checkFile(file); if (problem) invalid.file = problem }
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setProgress(0)
    try {
      await completeMilestone(milestone, { evidenceText: text, file }, setProgress)
      setProgress(null)
      await onDone()
    } catch (failure) {
      setProgress(null)
      if (failure instanceof ApiError && failure.fieldErrors.length) {
        setErrors(Object.fromEntries(failure.fieldErrors.map((e) => [e.field, e.message])))
      } else {
        setMessage(failure instanceof ApiError ? failure.message : vi.errors.network)
        if (failure instanceof ApiError && failure.status === 409) onStale()
      }
    }
  }

  return (
    <form id={id} noValidate onSubmit={submit} className={styles.inlineForm} aria-label={`Hoàn thành ${milestone.title}`}>
      {message && <p role="alert" className={styles.formError}>{message}</p>}
      <TextArea id={`${id}-minh-chung`} label="Minh chứng" help="Không bắt buộc. Mô tả ngắn kết quả hoặc đính kèm tệp."
        value={text} maxLength={2000} error={errors.evidenceText} disabled={busy} onChange={(e) => setText(e.target.value)} />
      <FileField id={`${id}-tep`} label="Tệp minh chứng" file={file} error={errors.file} progress={progress} disabled={busy}
        onChange={(next) => { setFile(next); setErrors((x) => { const r = { ...x }; delete r.file; const p = next && checkFile(next); return p ? { ...r, file: p } : r }) }} />
      <p className={styles.meta}>Sau khi lưu, mốc công việc không thể chuyển lại Chưa hoàn thành.</p>
      <div className={styles.formActions}>
        <Button onClick={onCancel} disabled={busy}>Hủy bỏ</Button>
        <Button type="submit" variant="primary" busy={busy} busyLabel="Đang lưu…">Lưu hoàn thành</Button>
      </div>
    </form>
  )
}

/** Title, description, due date (FR-37). Used inline by L-03 for add and edit. */
export function MilestoneForm({ id, milestone, submitLabel, save, onCancel, onDone, onStale }) {
  const [values, setValues] = useState({ title: milestone?.title ?? '', description: milestone?.description ?? '', dueDate: milestone?.dueDate ?? null })
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (key, field) => (value) => {
    setValues((v) => ({ ...v, [key]: value }))
    setErrors((e) => { const r = { ...e }; delete r[field]; return r })
  }

  async function submit(event) {
    event.preventDefault()
    setMessage('')
    const invalid = checkMilestone(values)
    setErrors(invalid)
    if (Object.keys(invalid).length) return
    setBusy(true)
    try {
      await save({ title: values.title.trim(), description: values.description.trim() || null, dueDate: values.dueDate })
      await onDone()
    } catch (failure) {
      if (failure instanceof ApiError && failure.fieldErrors.length) {
        setErrors(Object.fromEntries(failure.fieldErrors.map((e) => [e.field, e.message])))
      } else {
        setMessage(failure instanceof ApiError ? failure.message : vi.errors.network)
        if (failure instanceof ApiError && failure.status === 409) onStale?.()
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <form id={id} noValidate onSubmit={submit} className={styles.inlineForm} aria-label={submitLabel}>
      {message && <p role="alert" className={styles.formError}>{message}</p>}
      <TextField id={`${id}-tieu-de`} label="Tiêu đề" required value={values.title} maxLength={200}
        error={errors.milestoneTitle} disabled={busy} onChange={(e) => set('title', 'milestoneTitle')(e.target.value)} />
      <TextArea id={`${id}-mo-ta`} label="Mô tả" help="Không bắt buộc." value={values.description} maxLength={2000}
        error={errors.milestoneDescription} disabled={busy} onChange={(e) => set('description', 'milestoneDescription')(e.target.value)} />
      <DateField id={`${id}-han`} label="Hạn" required value={values.dueDate} error={errors.dueDate} disabled={busy}
        onChange={set('dueDate', 'dueDate')} />
      <div className={styles.formActions}>
        <Button onClick={onCancel} disabled={busy}>Hủy bỏ</Button>
        <Button type="submit" variant="primary" busy={busy} busyLabel="Đang lưu…">{submitLabel}</Button>
      </div>
    </form>
  )
}
