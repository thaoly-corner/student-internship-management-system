import { Link, useParams } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { request } from '../../api/http.js'
import { Breadcrumb } from '../../components/Breadcrumb.jsx'
import { PageHeader } from '../../components/PageHeader.jsx'
import { BlockError, EmptyState, Skeleton } from '../../components/States.jsx'
import { formatDateTime } from '../../lib/format.js'
import styles from './placements.module.css'

const LABELS = { APPLICATION_SUBMITTED: 'Nộp đơn ứng tuyển', APPLICATION_APPROVED: 'Duyệt đơn ứng tuyển', PLACEMENT_CREATED: 'Tạo hồ sơ thực tập', PLACEMENT_STARTED: 'Bắt đầu thực tập', PLACEMENT_COMPLETED: 'Hoàn thành thực tập', PLACEMENT_CANCELLED: 'Hủy thực tập', LECTURER_ASSIGNED: 'Phân công giảng viên', LECTURER_CHANGED: 'Đổi giảng viên', CANCELLATION_REQUESTED: 'Gửi yêu cầu hủy thực tập', CANCELLATION_REQUEST_ACCEPTED: 'Chấp nhận yêu cầu hủy thực tập', CANCELLATION_REQUEST_DECLINED: 'Từ chối yêu cầu hủy thực tập', MILESTONE_COMPLETED: 'Hoàn thành mốc công việc', MILESTONE_ADDED: 'Thêm mốc công việc', MILESTONE_UPDATED: 'Cập nhật mốc công việc', MILESTONE_REMOVED: 'Xóa mốc công việc', PROGRESS_UPDATE_SUBMITTED: 'Nộp báo cáo tiến độ', PROGRESS_UPDATE_EDITED: 'Cập nhật báo cáo tiến độ', PROGRESS_COMMENT_ADDED: 'Nhận xét báo cáo tiến độ', FINAL_REPORT_SUBMITTED: 'Nộp báo cáo cuối kỳ', FINAL_REPORT_RESUBMITTED: 'Nộp lại báo cáo cuối kỳ', EVALUATION_DRAFT_CREATED: 'Tạo đánh giá nháp', EVALUATION_SUBMITTED: 'Nộp đánh giá', EVALUATION_REOPENED: 'Mở lại đánh giá', LECTURER_EVALUATION_DRAFT_VOIDED: 'Hủy bản nháp đánh giá', PLACEMENT_END_DATE_CHANGED: 'Điều chỉnh ngày kết thúc', PLACEMENT_PERIOD_OVERRIDE_CHANGED: 'Cập nhật quyết định thời hạn' }
export function LifecyclePage() {
  const { id } = useParams()
  const query = useQuery({ queryKey: ['placements', 'trace', id], queryFn: () => request(`/placements/${id}/trace`) })
  return <div className={styles.page}>
    <Breadcrumb items={[]} current="Lịch sử thực tập" />
    <PageHeader title="Lịch sử thực tập" />
    {query.isPending && <div aria-busy="true"><Skeleton width="80%" /></div>}
    {query.isError && <BlockError message={query.error?.message || 'Không tải được lịch sử thực tập.'} onRetry={() => query.refetch()} />}
    {query.data?.length === 0 && <EmptyState>Chưa có lịch sử thực tập.</EmptyState>}
    {!!query.data?.length && <ol className={styles.history} aria-label="Dòng thời gian thực tập">{query.data.map((event) => <li key={event.id}>
      <strong>{LABELS[event.action] ?? 'Cập nhật thực tập'}</strong>
      <span className={styles.meta}>{event.actor && <>{event.actor} · </>}<time dateTime={event.at}>{formatDateTime(event.at)}</time></span>
    </li>)}</ol>}
  </div>
}
export function StudentResult({ placementId }) {
  const query = useQuery({ queryKey: ['placements', 'result', placementId], queryFn: () => request(`/placements/${placementId}/result`) })
  return <section className={styles.panel} aria-label="Kết quả thực tập">
    <h2 className={styles.panelTitle}>Kết quả thực tập</h2>
    {query.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
    {query.isError && (query.error?.code === 'RESULT_NOT_AVAILABLE' ? <p>Kết quả thực tập chưa được công bố.</p> : <BlockError message={query.error?.message || 'Không tải được kết quả thực tập.'} onRetry={() => query.refetch()} />)}
    {query.data && <><p>Điểm doanh nghiệp: {Number(query.data.companyMean).toFixed(1)}</p><p>Điểm giảng viên: {Number(query.data.lecturerMean).toFixed(1)}</p><p><strong>Điểm tổng kết: {Number(query.data.overall).toFixed(1)}</strong></p><p className={styles.meta}>Kết quả mang tính tham khảo.</p></>}
  </section>
}
export function LifecycleLink({ id }) { return <Link to={`/thuc-tap/${id}/lich-su`}>Xem lịch sử thực tập</Link> }

export function StudentResultsPage() {
  const query = useQuery({ queryKey: ['placements', 'student-results'], queryFn: () => request('/placements/mine/results') })
  return <div className={styles.page}>
    <PageHeader title="Kết quả thực tập" />
    {query.isPending && <div aria-busy="true"><Skeleton width="60%" /></div>}
    {query.isError && <BlockError message={query.error?.message || 'Không tải được danh sách thực tập.'} onRetry={() => query.refetch()} />}
    {query.data?.length === 0 && <EmptyState>Chưa có hồ sơ thực tập.</EmptyState>}
    {query.data?.map((placement) => <div key={placement.id} className={styles.main}>
      <h2>Thực tập {placement.code}</h2><LifecycleLink id={placement.id} /><StudentResult placementId={placement.id} />
    </div>)}
  </div>
}
