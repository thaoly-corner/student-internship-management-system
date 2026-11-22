import { Link } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { listProgress } from '../../api/progress.js'
import { listMilestones } from '../../api/milestones.js'
import { fileUrl, listDocuments } from '../../api/documents.js'
import { DataTable } from '../../components/DataTable.jsx'
import { BlockError, Skeleton } from '../../components/States.jsx'
import { formatDateTime, formatFileSize, weekLabel } from '../../lib/format.js'
import { MilestoneList } from '../milestones/MilestoneList.jsx'
import styles from './placements.module.css'
import { FinalReport } from '../documents/FinalReport.jsx'

/** K-06 "Tiến độ" (FR-42): the Coordinator reads every weekly update of the placement and opens it in X-05. */
export function ProgressTab({ placementId }) {
  const query = useQuery({ queryKey: ['progress', Number(placementId)], queryFn: () => listProgress(placementId) })
  const columns = [
    { key: 'week', header: 'Tuần báo cáo', render: (u) => <Link to={`/thuc-tap/${placementId}/bao-cao/${u.weekNumber}`}>{weekLabel(u.weekNumber, u.weekStart)}</Link> },
    { key: 'submitted', header: 'Ngày nộp', numeric: true, render: (u) => formatDateTime(u.submittedAt) },
    { key: 'comments', header: 'Nhận xét', render: (u) => u.commentCount ? <span className="num">{u.commentCount} nhận xét</span> : 'Chưa có' },
  ]
  return <DataTable caption="Báo cáo tiến độ" columns={columns} rows={query.data?.items} rowKey={(u) => u.id} loading={query.isPending}
    error={query.isError ? 'Không tải được báo cáo tiến độ.' : undefined} onRetry={() => query.refetch()} emptyMessage="Chưa có báo cáo tiến độ nào." />
}

/** K-06 "Mốc công việc": read-only for the Coordinator (only the assigned Lecturer tailors, FR-37). */
export function MilestonesTab({ placementId }) {
  const query = useQuery({ queryKey: ['milestones', Number(placementId)], queryFn: () => listMilestones(placementId) })
  if (query.isPending) return <Skeleton height={64} />
  if (query.isError) return <BlockError message="Không tải được mốc công việc." onRetry={() => query.refetch()} />
  return <MilestoneList listing={query.data} onChanged={() => query.refetch()} onStale={() => query.refetch()} />
}

/** K-06 "Tài liệu và báo cáo" (FR-46): related documents and the current final report with authorized downloads. */
export function DocumentsTab({ placementId }) {
  const query = useQuery({ queryKey: ['documents', Number(placementId)], queryFn: () => listDocuments(placementId) })
  const columns = [
    { key: 'title', header: 'Tiêu đề', render: (d) => d.title },
    { key: 'file', header: 'Tệp', render: (d) => <span className={styles.titleCell}>{d.file.name}<span className={`${styles.sub} num`}>{formatFileSize(d.file.sizeBytes)}</span></span> },
    { key: 'uploaded', header: 'Ngày tải lên', numeric: true, render: (d) => formatDateTime(d.uploadedAt) },
    { key: 'download', header: 'Thao tác', align: 'end', render: (d) => <a href={fileUrl(d.file.id)} download aria-label={`Tải xuống ${d.title}`}>Tải xuống</a> },
  ]
  return <><FinalReport placementId={placementId} /><DataTable caption="Tài liệu liên quan" columns={columns} rows={query.data?.items} rowKey={(d) => d.id} loading={query.isPending}
    error={query.isError ? 'Không tải được tài liệu.' : undefined} onRetry={() => query.refetch()} emptyMessage="Chưa có tài liệu nào." /></>
}
