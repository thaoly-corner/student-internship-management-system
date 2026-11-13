import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiError } from '../../api/http.js'
import { acceptCancellation, declineCancellation, listCancellations, requestCancellation } from '../../api/cancellations.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { TextArea } from '../../components/TextArea.jsx'
import { formatDateTime } from '../../lib/format.js'
import { vi } from '../../strings/vi.js'
import styles from './placements.module.css'

const STATUS = { OPEN: 'Đang chờ xử lý', ACCEPTED: 'Đã chấp nhận', DECLINED: 'Đã từ chối' }

/**
 * K-06 rail group "Yêu cầu hủy" (FR-77, PA-27): an Open request shows its reason and date with "Hủy thực tập theo
 * yêu cầu" or "Từ chối yêu cầu" (a note is required). Earlier requests stay listed with their decision.
 */
export function CoordinatorRequests({ placement, onDecided }) {
  const query = useQuery({ queryKey: ['cancellations', placement.id], queryFn: () => listCancellations(placement.id) })
  const [dialog, setDialog] = useState(null) // { kind: 'accept'|'decline', request }
  if (query.isPending) return <Skeleton width="70%" />
  if (query.isError) return <BlockError message="Không tải được yêu cầu hủy." onRetry={() => query.refetch()} />
  const items = query.data.items
  const open = items.find((r) => r.status === 'OPEN')

  async function confirm(note) {
    const { kind, request } = dialog
    try {
      if (kind === 'accept') await acceptCancellation(request)
      else await declineCancellation(request, note)
    } catch (failure) {
      await query.refetch()
      throw failure
    }
    setDialog(null)
    await query.refetch()
    await onDecided(kind === 'accept' ? 'Đã hủy thực tập theo yêu cầu của sinh viên.' : 'Đã từ chối yêu cầu hủy. Sinh viên sẽ thấy ghi chú của bạn.')
  }

  return (
    <section className={styles.panel} aria-labelledby="yeu-cau-huy">
      <h2 id="yeu-cau-huy" className={styles.panelTitle}>Yêu cầu hủy</h2>
      {items.length === 0 && <p className={styles.meta}>Chưa có yêu cầu hủy.</p>}
      {open && (
        <div className={styles.rail}>
          <p className={styles.meta}>Gửi ngày <span className="num">{formatDateTime(open.createdAt)}</span> · {STATUS.OPEN}</p>
          <p className={styles.reason}>Lý do: {open.reason}</p>
          {query.data.canDecide && (
            <div className={styles.inlineActions}>
              <Button variant="danger" onClick={() => setDialog({ kind: 'accept', request: open })}>Hủy thực tập theo yêu cầu</Button>
              <Button onClick={() => setDialog({ kind: 'decline', request: open })}>Từ chối yêu cầu</Button>
            </div>
          )}
        </div>
      )}
      {items.filter((r) => r.status !== 'OPEN').map((r) => (
        <p key={r.id} className={styles.meta}>
          {STATUS[r.status]} · <span className="num">{formatDateTime(r.decidedAt)}</span>{r.decidedBy ? ` · ${r.decidedBy}` : ''} — Lý do: {r.reason}
          {r.decisionNote ? ` · Ghi chú: ${r.decisionNote}` : ''}
        </p>
      ))}
      <ConfirmDialog open={dialog?.kind === 'accept'} title={`Hủy thực tập của ${placement.student.fullName} theo yêu cầu?`} danger
        confirmLabel="Hủy thực tập" busyLabel="Đang hủy…" onConfirm={confirm} onClose={() => setDialog(null)}>
        <p>Thực tập sẽ chuyển sang Đã hủy với lý do sinh viên đã nêu và không tính vào giới hạn một thực tập mỗi kỳ hay số chỗ của tin.</p>
      </ConfirmDialog>
      <ConfirmDialog open={dialog?.kind === 'decline'} title={`Từ chối yêu cầu hủy của ${placement.student.fullName}?`}
        reasonLabel="Ghi chú từ chối" reasonRequired confirmLabel="Từ chối yêu cầu" busyLabel="Đang lưu…"
        onConfirm={confirm} onClose={() => setDialog(null)}>
        <p>Thực tập giữ nguyên trạng thái. Sinh viên sẽ thấy ghi chú này và có thể gửi yêu cầu mới.</p>
      </ConfirmDialog>
    </section>
  )
}

/** S-06 rail (FR-77, Should): "Gửi yêu cầu hủy" with an inline reason; afterwards the pending line (PA-27). */
export function StudentRequest({ placementId }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: ['cancellations', placementId], queryFn: () => listCancellations(placementId) })
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  if (query.isPending) return <Skeleton width="60%" />
  if (query.isError) return <BlockError message="Không tải được yêu cầu hủy." onRetry={() => query.refetch()} />
  const pending = query.data.items.find((r) => r.status === 'OPEN')
  const declined = query.data.items.find((r) => r.status === 'DECLINED')

  async function submit(event) {
    event.preventDefault()
    if (!reason.trim()) { setError('Vui lòng nhập lý do.'); return }
    if (reason.trim().length > 2000) { setError('Lý do tối đa 2.000 ký tự.'); return }
    setBusy(true)
    try {
      await requestCancellation(placementId, reason.trim())
      setOpen(false)
      setReason('')
      await client.invalidateQueries({ queryKey: ['cancellations', placementId] })
    } catch (failure) {
      setError(failure instanceof ApiError ? (failure.fieldErrors[0]?.message ?? failure.message) : vi.errors.network)
      await query.refetch()
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className={styles.panel} aria-labelledby="yeu-cau-huy-sv">
      <h2 id="yeu-cau-huy-sv" className={styles.panelTitle}>Yêu cầu hủy thực tập</h2>
      {pending && <p role="status">Đã gửi yêu cầu hủy ngày <span className="num">{formatDateTime(pending.createdAt)}</span> · Đang chờ điều phối viên xử lý.</p>}
      {!pending && declined && <p className={styles.meta}>Yêu cầu trước đã bị từ chối · Ghi chú: {declined.decisionNote}</p>}
      {query.data.canRequest && !open && (
        <Button onClick={() => setOpen(true)} aria-expanded={false} aria-controls="yeu-cau-huy-form">Gửi yêu cầu hủy</Button>
      )}
      {open && (
        <form id="yeu-cau-huy-form" noValidate onSubmit={submit} className={styles.rail}>
          <TextArea id="yeu-cau-huy-ly-do" label="Lý do" required value={reason} maxLength={2000} error={error} disabled={busy}
            onChange={(e) => { setReason(e.target.value); setError('') }} help="Điều phối viên sẽ xem xét; trạng thái thực tập chỉ đổi khi yêu cầu được chấp nhận." />
          <div className={styles.inlineActions}>
            <Button type="submit" variant="primary" busy={busy} busyLabel="Đang gửi…">Gửi yêu cầu</Button>
            <Button disabled={busy} onClick={() => { setOpen(false); setError('') }}>Hủy bỏ</Button>
          </div>
        </form>
      )}
    </section>
  )
}
