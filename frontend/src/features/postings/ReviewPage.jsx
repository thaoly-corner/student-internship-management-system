import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { getPosting, publishPosting, rejectPosting } from '../../api/postings.js'
import { ApiError } from '../../api/http.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { formatDateTime } from '../../lib/format.js'
import { PostingFacts } from './PostingFacts.jsx'
import { POSTING_STATUS } from './postingLabels.js'
import { ClosePostingAction } from './ClosePostingAction.jsx'
import styles from './postings.module.css'

/**
 * K-02 review (T5 Decision; FR-12, BR4). Publish or reject (reason required) a Pending posting. After a decision
 * the next Pending posting is loaded, with the count remaining (QueueNext, raised from the video-feed challenger).
 */
export function ReviewPage() {
  const { id } = useParams()
  return <Review key={id} id={id} /> // a new posting starts with fresh dialog and notice state
}

function Review({ id }) {
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['postings', 'detail', id], queryFn: () => getPosting(id) })
  const [dialog, setDialog] = useState(null)
  const [refusal, setRefusal] = useState('')

  if (query.isError && query.error instanceof ApiError && query.error.status === 404) return <ErrorPage code="404" />
  const posting = query.data
  const pending = posting?.status === 'PENDING'
  const termClosed = posting?.term.status === 'CLOSED'

  async function decide(action, reason) {
    setRefusal('')
    const decided = action === 'publish'
      ? await publishPosting(posting.id, posting.version)
      : await rejectPosting(posting.id, reason, posting.version)
    await queryClient.invalidateQueries({ queryKey: ['postings'] })
    setDialog(null)
    const notice = action === 'publish' ? `Đã duyệt và đăng tin “${decided.title}”.` : `Đã từ chối tin “${decided.title}”.`
    const next = decided.queue?.nextPendingId
    navigate(next ? `/dpv/tin/${next}` : `/dpv/tin/${decided.id}`, { replace: true, state: { notice, queueDone: !next } })
  }

  async function confirm(action, reason) {
    try {
      await decide(action, reason)
    } catch (error) {
      if (error instanceof ApiError && (error.code === 'POSTING_NOT_PENDING' || error.code === 'STALE_STATE')) {
        setDialog(null)
        setRefusal(error.message)
        await query.refetch()
        return
      }
      throw error // shown inside the dialog
    }
  }

  const queue = posting?.queue

  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/dpv/tin', label: 'Duyệt tin thực tập' }]} current={posting?.title ?? 'Tin thực tập'} />
      {query.isPending && <div aria-busy="true"><Skeleton width={360} height={28} /></div>}
      {query.isError && <BlockError message="Không tải được tin thực tập." onRetry={() => query.refetch()} />}
      {posting && (
        <>
          <PageHeader title={posting.title}
            subline={pending && queue?.position ? <span className="num">Tin {queue.position}/{queue.total} chờ duyệt</span> : posting.company.name} />
          {location.state?.notice && (
            <Notice tone="success">
              {location.state.notice}{' '}
              {location.state.queueDone ? 'Đã xử lý hết tin chờ duyệt.' : queue?.total ? `Còn ${queue.total} tin chờ duyệt.` : ''}
            </Notice>
          )}
          {refusal && <Notice tone="error">{refusal}</Notice>}
          <div className={styles.split}>
            <div className={styles.main}><PostingFacts posting={posting} showSubmitted /></div>
            <aside className={styles.rail} aria-label="Quyết định">
              <div className={styles.panel}>
                <h2 className={styles.panelTitle}>Quyết định</h2>
                <StatusPill tone={POSTING_STATUS[posting.status].tone}>{POSTING_STATUS[posting.status].label}</StatusPill>
                <ClosePostingAction posting={posting} />
                {pending ? (
                  <>
                    <p className={styles.meta}>Duyệt để tin hiển thị cho sinh viên trong kỳ {posting.term.name}, hoặc từ chối kèm lý do để doanh nghiệp sửa.</p>
                    <div className={styles.actions}>
                      <Button variant="primary" block disabled={termClosed} reasonId={termClosed ? 'ky-da-dong' : undefined}
                        onClick={() => setDialog('publish')}>Duyệt và đăng</Button>
                      {termClosed && <p id="ky-da-dong" className={styles.meta}>Kỳ thực tập đã đóng nên không đăng tin được.</p>}
                      <Button variant="danger" block onClick={() => setDialog('reject')}>Từ chối…</Button>
                    </div>
                  </>
                ) : (
                  <>
                    <p className={styles.meta}>
                      {posting.status === 'REJECTED' ? 'Từ chối' : 'Duyệt'} lúc <span className="num">{formatDateTime(posting.decidedAt)}</span>
                      {posting.decidedByName ? ` · ${posting.decidedByName}` : ''}
                    </p>
                    {posting.rejectionReason && <p className={styles.reasonBox}><strong>Lý do: </strong>{posting.rejectionReason}</p>}
                  </>
                )}
              </div>
              {queue && queue.total > 0 && queue.nextPendingId && !pending && (
                <Link to={`/dpv/tin/${queue.nextPendingId}`}>Mở tin chờ duyệt tiếp theo</Link>
              )}
              <Link to="/dpv/tin">Về danh sách</Link>
            </aside>
          </div>

          <ConfirmDialog open={dialog === 'publish'} title={`Duyệt và đăng tin “${posting.title}”?`}
            confirmLabel="Duyệt và đăng" busyLabel="Đang đăng…" onConfirm={() => confirm('publish')} onClose={() => setDialog(null)}>
            Tin sẽ hiển thị cho sinh viên trong kỳ {posting.term.name}. Doanh nghiệp không sửa được tin sau khi đăng.
          </ConfirmDialog>
          <ConfirmDialog open={dialog === 'reject'} title={`Từ chối tin “${posting.title}”?`} confirmLabel="Từ chối tin"
            busyLabel="Đang gửi…" danger reasonLabel="Lý do từ chối" reasonRequired
            onConfirm={(reason) => confirm('reject', reason)} onClose={() => setDialog(null)}>
            {posting.company.name} sẽ thấy lý do và có thể sửa tin để gửi lại.
          </ConfirmDialog>
        </>
      )}
    </div>
  )
}
