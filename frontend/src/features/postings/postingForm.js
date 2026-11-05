// C-03 form model. The client checks mirror FR-10 for instant feedback; the server re-validates and decides.

export const FIELDS = ['termId', 'title', 'description', 'requirements', 'slots', 'location', 'workMode',
  'applicationDeadline', 'startDate', 'endDate']

const REQUIRED = {
  termId: 'Vui lòng chọn kỳ thực tập.',
  title: 'Vui lòng nhập vị trí.',
  description: 'Vui lòng nhập mô tả.',
  requirements: 'Vui lòng nhập yêu cầu hoặc kỹ năng.',
  slots: 'Vui lòng nhập số chỗ.',
  location: 'Vui lòng nhập địa điểm.',
  workMode: 'Vui lòng chọn hình thức làm việc.',
  applicationDeadline: 'Vui lòng nhập hạn nộp hồ sơ.',
  startDate: 'Vui lòng nhập ngày bắt đầu thực tập.',
  endDate: 'Vui lòng nhập ngày kết thúc thực tập.',
}
const MAX = { title: 200, description: 5000, requirements: 5000, location: 200 }
const TOO_LONG = {
  title: 'Vị trí tối đa 200 ký tự.', description: 'Mô tả tối đa 5.000 ký tự.',
  requirements: 'Yêu cầu tối đa 5.000 ký tự.', location: 'Địa điểm tối đa 200 ký tự.',
}

export const EMPTY = Object.fromEntries(FIELDS.map((f) => [f, f.endsWith('Date') || f === 'applicationDeadline' ? null : '']))

export function toValues(posting) {
  if (!posting) return { ...EMPTY }
  return {
    termId: String(posting.term.id), title: posting.title, description: posting.description,
    requirements: posting.requirements, slots: String(posting.slots), location: posting.location,
    workMode: posting.workMode, applicationDeadline: posting.applicationDeadline,
    startDate: posting.startDate, endDate: posting.endDate,
  }
}

export function toBody(values, version) {
  return {
    termId: values.termId ? Number(values.termId) : null,
    title: values.title.trim(), description: values.description.trim(), requirements: values.requirements.trim(),
    slots: values.slots === '' ? null : Number(values.slots), location: values.location.trim(),
    workMode: values.workMode || null, applicationDeadline: values.applicationDeadline,
    startDate: values.startDate, endDate: values.endDate, version,
  }
}

export function validate(values) {
  const errors = {}
  for (const field of FIELDS) {
    const value = values[field]
    const empty = value === null || value === undefined || String(value).trim() === ''
    if (empty) errors[field] = REQUIRED[field]
    else if (MAX[field] && String(value).trim().length > MAX[field]) errors[field] = TOO_LONG[field]
  }
  if (!errors.slots) {
    const slots = Number(values.slots)
    if (!Number.isInteger(slots) || slots < 1) errors.slots = 'Số chỗ phải từ 1 trở lên.'
    else if (slots > 1000) errors.slots = 'Số chỗ tối đa 1.000.'
  }
  // ISO yyyy-MM-dd strings compare correctly as text.
  if (!errors.applicationDeadline && !errors.startDate && values.applicationDeadline > values.startDate) {
    errors.applicationDeadline = 'Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu thực tập.'
  }
  if (!errors.startDate && !errors.endDate && values.startDate >= values.endDate) {
    errors.endDate = 'Ngày kết thúc phải sau ngày bắt đầu thực tập.'
  }
  return errors
}

export function isDirty(values, initial) {
  return FIELDS.some((field) => String(values[field] ?? '').trim() !== String(initial[field] ?? '').trim())
}
