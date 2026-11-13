// MSW component fixture only; MilestoneApiTest verifies real scope, BR8, PA-29 immutability and the template rules.
import { http, HttpResponse } from 'msw'

export function seedMilestones() {
  return [
    { id: 301, placementId: 501, title: 'Nộp kế hoạch thực tập', description: 'Kế hoạch 12 tuần đã thống nhất với người hướng dẫn.',
      dueDate: '2026-11-10', status: 'OPEN', overdue: true, completedAt: null, completedBy: null, evidenceText: null, evidenceFile: null, version: 0 },
    { id: 302, placementId: 501, title: 'Báo cáo giữa kỳ', description: null, dueDate: '2026-12-30', status: 'OPEN', overdue: false,
      completedAt: null, completedBy: null, evidenceText: null, evidenceFile: null, version: 0 },
    { id: 303, placementId: 502, title: 'Nộp kế hoạch thực tập', description: null, dueDate: '2026-11-01', status: 'COMPLETED', overdue: false,
      completedAt: '2026-10-30T08:15:00Z', completedBy: 'Lê Minh Khang', evidenceText: 'Đã gửi kế hoạch qua email.',
      evidenceFile: { id: 9200, name: 'ke-hoach.pdf', sizeBytes: 20480 }, version: 1 },
    { id: 304, placementId: 502, title: 'Demo sản phẩm', description: null, dueDate: '2027-01-15', status: 'OPEN', overdue: false,
      completedAt: null, completedBy: null, evidenceText: null, evidenceFile: null, version: 0 },
  ]
}

export function seedTemplate() {
  return [
    { id: 1, title: 'Nộp kế hoạch thực tập', description: 'Kế hoạch tuần đầu', dueOffsetDays: 7, version: 0 },
    { id: 2, title: 'Báo cáo giữa kỳ', description: null, dueOffsetDays: 45, version: 0 },
  ]
}

const problem = (status, code, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title: 'Lỗi', detail, ...(fieldErrors ? { fieldErrors } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } })
const STALE = 'Hồ sơ đã được người khác cập nhật. Vui lòng tải lại.'
const NO_LECTURER = 'Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ.'
const FILE_PART = /name="file"; filename="([^"]*)"/
const TEXT_PART = /name="evidenceText"\r\n\r\n([^\r]*)/

export function milestoneHandlers(state) {
  const placement = (id) => state.placements.find((p) => p.id === Number(id))
  const active = (p) => ['APPROVED', 'IN_PROGRESS'].includes(p.status)
  const strip = ({ placementId: _ignored, ...rest }) => rest
  return [
    http.get('/api/v1/placements/:id/milestones', ({ params }) => {
      const p = placement(params.id)
      const owner = state.session?.role === 'STUDENT' && p.student.id === state.session.id
      const blocked = !active(p) ? 'PLACEMENT_READ_ONLY' : p.lecturer ? null : 'LECTURER_REQUIRED'
      const items = state.milestones.filter((m) => m.placementId === p.id).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).map(strip)
      return HttpResponse.json({ items, canComplete: owner && !blocked, completeBlocked: owner ? blocked : null,
        canEdit: state.session?.role === 'LECTURER' && p.lecturer?.id === state.session.id && active(p) })
    }),
    http.post('/api/v1/milestones/:id/complete', async ({ request, params }) => {
      const m = state.milestones.find((x) => x.id === Number(params.id))
      if (!placement(m.placementId).lecturer) return problem(409, 'LECTURER_REQUIRED', NO_LECTURER)
      if (m.status !== 'OPEN') return problem(409, 'MILESTONE_COMPLETED', 'Mốc công việc đã hoàn thành nên không thể thay đổi. Vui lòng tải lại.')
      const raw = await request.text()
      const name = FILE_PART.exec(raw)?.[1]
      Object.assign(m, { status: 'COMPLETED', overdue: false, completedAt: '2026-11-13T04:00:00Z', completedBy: state.session.fullName,
        evidenceText: TEXT_PART.exec(raw)?.[1] ?? null, evidenceFile: name ? { id: 9300, name, sizeBytes: 2048 } : null, version: m.version + 1 })
      state.completions += 1
      return HttpResponse.json(strip(m))
    }),
    http.post('/api/v1/placements/:id/milestones', async ({ request, params }) => {
      const body = await request.json()
      const m = { id: 400 + state.milestones.length, placementId: Number(params.id), ...body, status: 'OPEN', overdue: false,
        completedAt: null, completedBy: null, evidenceText: null, evidenceFile: null, version: 0 }
      state.milestones.push(m)
      return HttpResponse.json(strip(m), { status: 201 })
    }),
    http.put('/api/v1/milestones/:id', async ({ request, params }) => {
      const m = state.milestones.find((x) => x.id === Number(params.id)), body = await request.json()
      if (body.version !== m.version) return problem(409, 'STALE_STATE', STALE)
      Object.assign(m, { title: body.title, description: body.description, dueDate: body.dueDate, version: m.version + 1 })
      return HttpResponse.json(strip(m))
    }),
    http.delete('/api/v1/milestones/:id', ({ params }) => {
      state.milestones = state.milestones.filter((x) => x.id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
    http.get('/api/v1/milestone-template/items', () => HttpResponse.json([...state.template].sort((a, b) => a.dueOffsetDays - b.dueOffsetDays))),
    http.post('/api/v1/milestone-template/items', async ({ request }) => {
      const body = await request.json()
      const item = { id: 10 + state.template.length, ...body, version: 0 }
      state.template.push(item)
      return HttpResponse.json(item, { status: 201 })
    }),
    http.put('/api/v1/milestone-template/items/:id', async ({ request, params }) => {
      const item = state.template.find((t) => t.id === Number(params.id)), body = await request.json()
      if (body.version !== item.version) return problem(409, 'STALE_STATE', STALE)
      Object.assign(item, { title: body.title, description: body.description, dueOffsetDays: body.dueOffsetDays, version: item.version + 1 })
      return HttpResponse.json(item)
    }),
    http.delete('/api/v1/milestone-template/items/:id', ({ params }) => {
      state.template = state.template.filter((t) => t.id !== Number(params.id))
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
