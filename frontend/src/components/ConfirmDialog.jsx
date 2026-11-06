import { useEffect, useId, useRef, useState } from 'react'
import { CircleAlert } from 'lucide-react'
import { Button } from './Button.jsx'
import { TextArea } from './TextArea.jsx'
import { ApiError } from '../api/http.js'
import { vi } from '../strings/vi.js'
import styles from './ConfirmDialog.module.css'

const REASON_REQUIRED = 'Vui lòng nhập lý do.'

/**
 * Confirmation for locking, irreversible or consequential actions only (COMPONENT-INVENTORY §6).
 * The title names the action and the object; the confirm button names the action, never "OK".
 * Native <dialog>: focus is trapped, Escape cancels, and focus returns to the trigger on close.
 * When `reasonLabel` is set, a reason is collected; `reasonRequired` blocks confirming while it is empty.
 * `onConfirm(reason)` may throw an ApiError; its Vietnamese message is shown inside the dialog.
 */
export function ConfirmDialog({
  open, title, children, confirmLabel, busyLabel, cancelLabel = 'Hủy bỏ', danger = false,
  reasonLabel, reasonRequired = false, reasonMaxLength = 2000, onConfirm, onClose,
}) {
  const dialogRef = useRef(null)
  const returnFocusRef = useRef(null)
  const titleId = useId()
  const bodyId = useId()
  const [reason, setReason] = useState('')
  const [reasonError, setReasonError] = useState('')
  const [serverError, setServerError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (open && !dialog.open) {
      returnFocusRef.current = document.activeElement
      setReason('')
      setReasonError('')
      setServerError('')
      if (typeof dialog.showModal === 'function') dialog.showModal()
      else dialog.setAttribute('open', '')
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close()
      else dialog.removeAttribute('open')
      returnFocusRef.current?.focus?.()
    }
  }, [open])

  async function confirm() {
    if (reasonRequired && !reason.trim()) {
      setReasonError(REASON_REQUIRED)
      return
    }
    setBusy(true)
    setServerError('')
    try {
      await onConfirm(reason.trim())
    } catch (error) {
      const reasonFailure = error instanceof ApiError ? error.fieldErrors.find((field) => field.field === 'reason') : null
      setServerError(reasonFailure?.message ?? (error instanceof ApiError ? error.message : vi.errors.network))
    } finally {
      setBusy(false)
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose() }}
    >
      <h2 id={titleId} className={styles.title}>{title}</h2>
      <div id={bodyId} className={styles.body}>{children}</div>

      {reasonLabel && (
        <TextArea
          label={reasonLabel}
          required={reasonRequired}
          value={reason}
          maxLength={reasonMaxLength}
          help={`Tối đa ${reasonMaxLength.toLocaleString('vi-VN')} ký tự.`}
          error={reasonError}
          onChange={(event) => { setReason(event.target.value); if (reasonError) setReasonError('') }}
        />
      )}

      {serverError && (
        <p className={styles.refusal} role="alert">
          <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className={styles.refusalIcon} />
          {serverError}
        </p>
      )}

      <div className={styles.actions}>
        <Button variant="secondary" onClick={onClose} disabled={busy}>{cancelLabel}</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={confirm} busy={busy} busyLabel={busyLabel}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
