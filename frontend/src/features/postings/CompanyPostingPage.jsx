import { useLocation, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { getPosting } from '../../api/postings.js'
import { ApiError } from '../../api/http.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { ButtonLink } from '../../components/Button.jsx'
import { Notice } from '../../components/Notice.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, ReadOnlyBanner, Skeleton } from '../../components/States.jsx'
import { StatusPill } from '../../components/StatusPill.jsx'
import { ErrorPage } from '../errors/ErrorPage.jsx'
import { formatDateTime } from '../../lib/format.js'
import { PostingFacts } from './PostingFacts.jsx'
import { POSTING_STATUS } from './postingLabels.js'
import { ClosePostingAction } from './ClosePostingAction.jsx'
import styles from './postings.module.css'

/** A Company's own posting, read-only, with its review outcome (C-02 row → detail; FR-11, FR-12). */
export function CompanyPostingPage() {
  const { id } = useParams()
  const location = useLocation()
  const query = useQuery({ queryKey: ['postings', 'detail', id], queryFn: () => getPosting(id) })

  if (query.isError && query.error instanceof ApiError && query.error.status === 404) return <ErrorPage code="404" />
  const posting = query.data

  return (
    <div className={styles.page}>
      <Breadcrumb items={[{ to: '/dn/tin', label: 'Tin thực tập của tôi' }]} current={posting?.title ?? 'Tin thực tập'} />
      {query.isPending && <div aria-busy="true"><Skeleton width={320} height={28} /></div>}
      {query.isError && <BlockError message="Không tải được tin thực tập." onRetry={() => query.refetch()} />}
      {posting && (
        <>
          <PageHeader
            title={posting.title}
            subline={posting.company.name}
            actions={posting.editable ? <ButtonLink variant="primary" to={`/dn/tin/${posting.id}/sua`}>Sửa tin</ButtonLink> : undefined}
          />
          {location.state?.notice && <Notice tone="success">{location.state.notice}</Notice>}
          <div className={styles.split}>
            <div className={styles.main}><PostingFacts posting={posting} showSubmitted /></div>
            <aside className={styles.rail}>
              <div className={styles.panel}>
                <h2 className={styles.panelTitle}>Trạng thái</h2>
                <StatusPill tone={POSTING_STATUS[posting.status].tone}>{POSTING_STATUS[posting.status].label}</StatusPill>
                <ClosePostingAction posting={posting} />
                {posting.status === 'PENDING' && <p className={styles.meta}>Đang chờ điều phối viên duyệt. Tin chưa hiển thị cho sinh viên.</p>}
                {posting.status === 'PUBLISHED' && (
                  <p className={styles.meta}>Đã đăng <span className="num">{formatDateTime(posting.decidedAt)}</span>. Sinh viên trong kỳ đang mở xem được tin này.</p>
                )}
                {posting.status === 'REJECTED' && (
                  <>
                    <p className={styles.meta}>Bị từ chối <span className="num">{formatDateTime(posting.decidedAt)}</span>.</p>
                    <p className={styles.reasonBox}><strong>Lý do: </strong>{posting.rejectionReason}</p>
                    <p className={styles.meta}>Sửa tin và lưu để gửi lại cho điều phối viên duyệt.</p>
                  </>
                )}
                {!posting.editable && <ReadOnlyBanner>Tin đã đăng hoặc đã đóng không thể sửa.</ReadOnlyBanner>}
              </div>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}
