// MSW component fixture only; M14ApiTest verifies real one-open-request, decline-note, accept and change-Lecturer rules.
import { http, HttpResponse } from 'msw'

const problem = (status, code, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title: 'Lỗi', detail, ...(fieldErrors ? { fieldErrors } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } })

export function cancellationHandlers(state) {
  const placement = (id) => state.placements.find((p) => p.id === Number(id))
  const active = (p) => ['APPROVED', 'IN_PROGRESS'].includes(p.status)
  return [
    http.get('/api/v1/placements/classes', () => HttpResponse.json(['MT22KH03'])),
    http.get('/api/v1/cancellation-requests/open-count', () => HttpResponse.json({
      open: state.cancellations.filter((r) => r.status === 'OPEN' && active(placement(r.placementId))).length })),
    http.get('/api/v1/placements/:id/cancellation-requests', ({ params }) => {
      const p = placement(params.id)
      const items = state.cancellations.filter((r) => r.placementId === p.id).reverse()
      const owner = state.session?.role === 'STUDENT' && p.student.id === state.session.id
      return HttpResponse.json({ items, canRequest: owner && active(p) && !items.some((r) => r.status === 'OPEN'),
        canDecide: state.session?.role === 'COORDINATOR' && active(p) })
    }),
    http.post('/api/v1/placements/:id/cancellation-requests', async ({ request, params }) => {
      const p = placement(params.id)
      if (state.cancellations.some((r) => r.placementId === p.id && r.status === 'OPEN')) {
        return problem(409, 'OPEN_REQUEST_EXISTS', 'Bạn đã gửi yêu cầu hủy và đang chờ điều phối viên xử lý.')
      }
      const { reason } = await request.json()
      const r = { id: 900 + state.cancellations.length, placementId: p.id, reason, status: 'OPEN', createdAt: '2026-11-13T07:00:00Z',
        decidedAt: null, decidedBy: null, decisionNote: null, version: 0 }
      state.cancellations.push(r)
      return HttpResponse.json(r, { status: 201 })
    }),
    http.post('/api/v1/cancellation-requests/:id/accept', ({ params }) => {
      const r = state.cancellations.find((x) => x.id === Number(params.id))
      const p = placement(r.placementId)
      Object.assign(r, { status: 'ACCEPTED', decidedAt: '2026-11-13T08:00:00Z', decidedBy: state.session.fullName, version: r.version + 1 })
      Object.assign(p, { status: 'CANCELLED', cancellation: { at: r.decidedAt, by: state.session.fullName, reason: r.reason }, version: p.version + 1 })
      return HttpResponse.json(r)
    }),
    http.post('/api/v1/cancellation-requests/:id/decline', async ({ request, params }) => {
      const r = state.cancellations.find((x) => x.id === Number(params.id))
      const { note } = await request.json()
      Object.assign(r, { status: 'DECLINED', decidedAt: '2026-11-13T08:00:00Z', decidedBy: state.session.fullName, decisionNote: note, version: r.version + 1 })
      return HttpResponse.json(r)
    }),
    http.put('/api/v1/placements/:id/lecturer/change', async ({ request, params }) => {
      const p = placement(params.id), body = await request.json()
      if (p.version !== body.version) return problem(409, 'STALE_STATE', 'Hồ sơ đã được người khác cập nhật. Vui lòng tải lại.')
      const lecturer = state.lecturers.find((l) => l.id === body.lecturerId)
      p.lecturer = { id: lecturer.id, name: lecturer.fullName }; p.version++
      return HttpResponse.json(p)
    }),
  ]
}
