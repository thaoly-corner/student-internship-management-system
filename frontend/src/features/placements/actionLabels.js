/**
 * One Vietnamese label per audited action, shared by the X-03 log and the K-06 "Lịch sử thao tác" (CLAUDE.md rule 2:
 * consistent terminology). Both lists show the same action with the same words.
 */
export const ACTION_LABELS = {
  APPLICATION_SUBMITTED: 'Nộp đơn ứng tuyển',
  APPLICATION_APPROVED: 'Duyệt đơn ứng tuyển',
  PLACEMENT_CREATED: 'Tạo hồ sơ thực tập',
  PLACEMENT_STARTED: 'Bắt đầu thực tập',
  PLACEMENT_COMPLETED: 'Hoàn thành thực tập',
  PLACEMENT_CANCELLED: 'Hủy thực tập',
  LECTURER_ASSIGNED: 'Phân công giảng viên',
  LECTURER_CHANGED: 'Đổi giảng viên',
  CANCELLATION_REQUESTED: 'Gửi yêu cầu hủy thực tập',
  CANCELLATION_REQUEST_ACCEPTED: 'Chấp nhận yêu cầu hủy thực tập',
  CANCELLATION_REQUEST_DECLINED: 'Từ chối yêu cầu hủy thực tập',
  MILESTONE_COMPLETED: 'Hoàn thành mốc công việc',
  MILESTONE_ADDED: 'Thêm mốc công việc',
  MILESTONE_UPDATED: 'Cập nhật mốc công việc',
  MILESTONE_REMOVED: 'Xóa mốc công việc',
  PROGRESS_UPDATE_SUBMITTED: 'Nộp báo cáo tiến độ',
  PROGRESS_UPDATE_EDITED: 'Cập nhật báo cáo tiến độ',
  PROGRESS_COMMENT_ADDED: 'Nhận xét báo cáo tiến độ',
  DOCUMENT_UPLOADED: 'Tải lên tài liệu liên quan',
  DOCUMENT_DELETED: 'Xóa tài liệu liên quan',
  FINAL_REPORT_SUBMITTED: 'Nộp báo cáo cuối kỳ',
  FINAL_REPORT_RESUBMITTED: 'Nộp lại báo cáo cuối kỳ',
  EVALUATION_DRAFT_CREATED: 'Tạo đánh giá nháp',
  EVALUATION_SUBMITTED: 'Nộp đánh giá',
  EVALUATION_REOPENED: 'Mở lại đánh giá',
  LECTURER_EVALUATION_DRAFT_VOIDED: 'Hủy bản nháp đánh giá',
  PLACEMENT_END_DATE_CHANGED: 'Điều chỉnh ngày kết thúc',
  PLACEMENT_PERIOD_OVERRIDE_CHANGED: 'Cập nhật quyết định thời hạn',
}

export const actionLabel = (action) => ACTION_LABELS[action] ?? 'Cập nhật thực tập'
