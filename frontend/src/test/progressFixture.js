// MSW component fixture only; ProgressApiTest verifies real week rules, BR8, edit window, scope and comments.
import { http, HttpResponse } from 'msw'

export function seedProgress() {
  return [
    { id: 601, placementId: 502, weekStart: '2026-11-02', weekNumber: 1, completedWork: 'Cài đặt môi trường.', blockers: 'Không có.',
      nextSteps: 'Đọc tài liệu API.', submittedAt: '2026-11-06T09:00:00Z', updatedAt: '2026-11-06T09:00:00Z', files: [],
      comments: [{ id: 1, author: 'TS. Lê Hoàng Phúc', text: 'Tốt, tiếp tục.', createdAt: '2026-11-07T02:00:00Z' }], version: 0, editableNow: false },
    { id: 602, placementId: 502, weekStart: '2026-11-09', weekNumber: 2, completedWork: 'Viết API đăng nhập.', blockers: 'Chưa có dữ liệu mẫu.',
      nextSteps: 'Viết test.', submittedAt: '2026-11-12T09:00:00Z', updatedAt: '2026-11-12T09:00:00Z',
      files: [{ id: 9400, name: 'tuan-2.pdf', sizeBytes: 4096 }], comments: [], version: 0, editableNow: true },
  ]
}

const problem = (status, code, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title: 'Lỗi', detail, ...(fieldErrors ? { fieldErrors } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } })
const part = (raw, name) => new RegExp(`name="${name}"\\r\\n\\r\\n([^\\r]*)`).exec(raw)?.[1]

export function progressHandlers(state) {
  const placement = (id) => state.placements.find((p) => p.id === Number(id))
  const active = (p) => ['APPROVED', 'IN_PROGRESS'].includes(p.status)
  const owner = (p) => state.session?.role === 'STUDENT' && p.student.id === state.session.id
  const detail = (u) => {
    const p = placement(u.placementId)
    const siblings = state.progress.filter((x) => x.placementId === u.placementId).sort((a, b) => b.weekStart.localeCompare(a.weekStart))
    const i = siblings.indexOf(u)
    return { id: u.id, placementId: u.placementId, weekStart: u.weekStart, weekNumber: u.weekNumber, completedWork: u.completedWork,
      blockers: u.blockers, nextSteps: u.nextSteps, submittedAt: u.submittedAt, updatedAt: u.updatedAt, files: u.files, comments: u.comments,
      canEdit: owner(p) && active(p) && Boolean(p.lecturer) && u.editableNow,
      canComment: state.session?.role === 'LECTURER' && p.lecturer?.id === state.session.id && active(p),
      previousId: siblings[i + 1]?.id ?? null, nextId: siblings[i - 1]?.id ?? null, version: u.version }
  }
  return [
    http.get('/api/v1/progress-updates/awaiting-comment', () => HttpResponse.json(state.progress
      .filter((u) => placement(u.placementId).lecturer?.id === state.session.id && u.comments.length === 0)
      .map((u) => ({ id: u.id, placementId: u.placementId, studentName: placement(u.placementId).student.fullName, weekStart: u.weekStart, weekNumber: u.weekNumber, submittedAt: u.submittedAt })))),
    http.get('/api/v1/placements/:id/progress-updates', ({ params }) => {
      const p = placement(params.id)
      const blocked = !active(p) ? 'PLACEMENT_READ_ONLY' : p.lecturer ? null : 'LECTURER_REQUIRED'
      const items = state.progress.filter((u) => u.placementId === p.id).sort((a, b) => b.weekStart.localeCompare(a.weekStart))
        .map((u) => ({ id: u.id, weekStart: u.weekStart, weekNumber: u.weekNumber, submittedAt: u.submittedAt, updatedAt: u.updatedAt,
          commentCount: u.comments.length, editable: owner(p) && !blocked && u.editableNow }))
      return HttpResponse.json({ items, canCreate: owner(p) && !blocked, createBlocked: owner(p) ? blocked : null })
    }),
    http.get('/api/v1/placements/:id/reporting-weeks', ({ params }) => {
      const p = placement(params.id)
      const has = (w) => state.progress.find((u) => u.placementId === p.id && u.weekStart === w)
      return HttpResponse.json([['2026-11-09', 2], ['2026-11-02', 1]].map(([w, n]) => ({ weekStart: w, weekNumber: n, updateId: has(w)?.id ?? null, editable: Boolean(has(w)?.editableNow) })))
    }),
    http.get('/api/v1/progress-updates/:id', ({ params }) => {
      const u = state.progress.find((x) => x.id === Number(params.id))
      return u ? HttpResponse.json(detail(u)) : problem(404, 'NOT_FOUND', 'Không tìm thấy')
    }),
    http.post('/api/v1/placements/:id/progress-updates', async ({ request, params }) => {
      const p = placement(params.id)
      if (!p.lecturer) return problem(409, 'LECTURER_REQUIRED', 'Chưa có giảng viên hướng dẫn.')
      const raw = await request.text()
      const weekStart = part(raw, 'weekStart')
      if (state.progress.some((u) => u.placementId === p.id && u.weekStart === weekStart)) {
        return problem(409, 'WEEK_ALREADY_REPORTED', 'Tuần này đã có báo cáo. Bạn có thể sửa báo cáo đã gửi.')
      }
      const u = { id: 700 + state.progress.length, placementId: p.id, weekStart, weekNumber: weekStart === '2026-11-09' ? 2 : 1,
        completedWork: part(raw, 'completedWork'), blockers: part(raw, 'blockers'), nextSteps: part(raw, 'nextSteps'),
        submittedAt: '2026-11-13T05:00:00Z', updatedAt: '2026-11-13T05:00:00Z', files: [], comments: [], version: 0, editableNow: true }
      state.progress.push(u)
      return HttpResponse.json(detail(u), { status: 201 })
    }),
    http.put('/api/v1/progress-updates/:id', async ({ request, params }) => {
      const u = state.progress.find((x) => x.id === Number(params.id))
      const raw = await request.text()
      if (Number(part(raw, 'version')) !== u.version) return problem(409, 'STALE_STATE', 'Hồ sơ đã được người khác cập nhật. Vui lòng tải lại.')
      Object.assign(u, { completedWork: part(raw, 'completedWork'), blockers: part(raw, 'blockers'), nextSteps: part(raw, 'nextSteps'), version: u.version + 1 })
      return HttpResponse.json(detail(u))
    }),
    http.post('/api/v1/progress-updates/:id/comments', async ({ request, params }) => {
      const u = state.progress.find((x) => x.id === Number(params.id))
      const { text } = await request.json()
      u.comments.push({ id: u.comments.length + 10, author: state.session.fullName, text, createdAt: '2026-11-13T06:00:00Z' })
      return HttpResponse.json(detail(u), { status: 201 })
    }),
  ]
}
