import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CircleAlert } from 'lucide-react'
import { getPosting } from '../../api/postings.js'
import { applyToPosting } from '../../api/applications.js'
import { ApiError } from '../../api/http.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { Button } from '../../components/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { formatDate, formatDateTime } from '../../lib/format.js'
import { PostingFacts } from '../postings/PostingFacts.jsx'
import { APPLICATION_STATUS } from './applicationLabels.js'
import styles from './applications.module.css'

/**
 * S-04 Chi tiết tin và ứng tuyển (FR-16, FR-18; FR-19 to FR-21). The apply panel shows what the server will
 * decide: already applied (FR-19, PA-18), or the sentence explaining why applying is closed (FR-20, FR-21, PA-31).
 * The server re-checks on submit; a refusal there is shown inside the dialog.
 */
export function StudentPostingPage() {
  const { id } = useParams()
  return <StudentPosting key={id} id={id} />
}

function StudentPosting({ id }) {
  const queryClient = useQueryClient()
  const query = useQuery({ queryKey: ['postings', 'detail', id], queryFn: () => getPosting(id) })
  const [confirming, setConfirming] = useState(false)
  const [applied, setApplied] = useState(false)

  if (query.error instanceof ApiError && query.error.status === 404) return <ErrorPage code="404" />
  const posting = query.data

  async function apply() {
    try {
      await applyToPosting(posting.id)
    } catch (error) {
      await query.refetch() // the panel then shows the rule that refused it
      throw error
    }
    await queryClient.invalidateQueries({ queryKey: ['postings'] })
    await queryClient.invalidateQueries({ queryKey: ['applications'] })
    setConfirming(false)
    setApplied(true)
  }

  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/sv/tin', label: 'Tin thực tập' }]} current={posting?.title ?? 'Chi tiết tin'} />
      {query.isPending && <div aria-busy="true"><Skeleton width={360} height={28} /></div>}
      {query.isError && !(query.error instanceof ApiError && query.error.status === 404) && (
        <BlockError message="Không tải được tin thực tập." onRetry={() => query.refetch()} />
      )}
      {posting && (
        <>
          <PageHeader title={posting.title} subline={posting.company.name} />
          {applied && (
            <Notice tone="success">
              Đã gửi đơn ứng tuyển. Trạng thái: Chờ xét duyệt. <Link to="/sv/don">Xem đơn ứng tuyển của tôi</Link>
            </Notice>
          )}
          <div className={styles.split}>
            <div className={styles.main}><PostingFacts posting={posting} /></div>
            <aside className={styles.rail} aria-label="Ứng tuyển">
              <ApplyPanel posting={posting} onApply={() => setConfirming(true)} />
            </aside>
          </div>
          <ConfirmDialog open={confirming} title={`Ứng tuyển vị trí “${posting.title}” tại ${posting.company.name}?`}
            confirmLabel="Gửi đơn ứng tuyển" busyLabel="Đang gửi…" onConfirm={apply} onClose={() => setConfirming(false)}>
            Đơn sẽ được gửi tới điều phối viên để xét duyệt. Mỗi tin chỉ ứng tuyển được một lần.
          </ConfirmDialog>
        </>
      )}
    </div>
  )
}

function ApplyPanel({ posting, onApply }) {
  const mine = posting.student?.myApplication
  const block = posting.student?.applyBlock
  return (
    <div className={styles.panel}>
      <h2 className={styles.panelTitle}>Ứng tuyển</h2>
      {mine ? (
        <>
          <p>
            Bạn đã ứng tuyển tin này ngày <span className="num">{formatDateTime(mine.submittedAt).slice(0, 10)}</span>.
          </p>
          <StatusPill tone={APPLICATION_STATUS[mine.status].tone}>{APPLICATION_STATUS[mine.status].label}</StatusPill>
          <Link to="/sv/don">Xem đơn ứng tuyển của tôi</Link>
        </>
      ) : (
        <div className={styles.actions}>
          <p className={styles.meta}>Hạn nộp hồ sơ: <span className="num">{formatDate(posting.applicationDeadline)}</span></p>
          <Button variant="primary" block disabled={Boolean(block)} reasonId={block ? 'ly-do-khong-ung-tuyen' : undefined}
            onClick={onApply}>Ứng tuyển</Button>
          {block && (
            <p id="ly-do-khong-ung-tuyen" className={styles.refusal}>
              <CircleAlert size={16} strokeWidth={1.75} aria-hidden="true" className={styles.refusalIcon} />
              {block}
            </p>
          )}
        </div>
      )}
    </div>
  )
}
