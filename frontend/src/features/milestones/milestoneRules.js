// Display rules shared by S-01, S-06 and L-03 (FR-39). The server computes `overdue`; this only picks and labels.

export const MILESTONE_STATUS = {
  OPEN: { label: 'Chưa hoàn thành', tone: 'active' },
  COMPLETED: { label: 'Hoàn thành', tone: 'done' },
}

/** The Open milestone with the earliest due date (the list already comes ordered by due date), or null. */
export function nextMilestone(items = []) {
  return items.find((m) => m.status === 'OPEN') ?? null
}

export const BLOCKED_REASON = {
  LECTURER_REQUIRED: 'Chưa có giảng viên hướng dẫn',
  PLACEMENT_READ_ONLY: 'Thực tập đã hoàn thành hoặc đã hủy',
}

/** Client mirror of the server's field rules for a milestone form (title, description, due date). */
export function checkMilestone({ title, description, dueDate }) {
  const errors = {}
  if (!title.trim()) errors.milestoneTitle = 'Vui lòng nhập tiêu đề mốc công việc.'
  else if (title.trim().length > 200) errors.milestoneTitle = 'Tiêu đề mốc công việc tối đa 200 ký tự.'
  if (description.trim().length > 2000) errors.milestoneDescription = 'Mô tả tối đa 2.000 ký tự.'
  if (dueDate !== undefined && !dueDate) errors.dueDate = 'Vui lòng nhập hạn hoàn thành.'
  return errors
}
