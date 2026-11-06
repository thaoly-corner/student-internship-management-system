import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { closePosting } from '../../api/postings.js'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice.jsx'

/** FR-15: shared by Company C-02 and Coordinator K-02; the server checks ownership and the current version. */
export function ClosePostingAction({ posting, onClosed }) {
  const [open, setOpen] = useState(false), [notice, setNotice] = useState('')
  const client = useQueryClient()
  async function close() {
    await closePosting(posting.id, posting.version)
    setOpen(false)
    const message = `Đã đóng tin “${posting.title}”. Tin không nhận đơn mới.`
    if (onClosed) onClosed(message); else setNotice(message)
    await Promise.all(['postings', 'applications'].map((key) => client.invalidateQueries({ queryKey: [key] })))
  }
  return <>
    {notice && <Notice tone="success">{notice}</Notice>}
    {posting.status === 'PUBLISHED' && <Button variant="tertiary" aria-label={`Đóng tin ${posting.title}`} onClick={() => setOpen(true)}>Đóng tin</Button>}
    <ConfirmDialog open={open} title={`Đóng tin “${posting.title}”?`} confirmLabel="Đóng tin" busyLabel="Đang đóng tin…" onConfirm={close} onClose={() => setOpen(false)}>
      Tin đã đóng sẽ không nhận đơn mới. Các đơn đã nộp được giữ nguyên để điều phối viên xét duyệt.
    </ConfirmDialog>
  </>
}
