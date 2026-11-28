// MSW component fixture only; PlacementApiTest verifies real server authorization and transactions.
import { http, HttpResponse } from 'msw'

export function seedPlacements() {
  const base = { company: { id: 1, name: 'Công ty TNHH Công nghệ Lá Me' }, posting: { id: 3, name: 'Thực tập sinh Web' },
    term: { id: 10, name: 'HK1 2026–2027', status: 'OPEN' }, startDate: '2026-11-15', plannedEndDate: '2027-02-15',
    status: 'APPROVED', approvedAt: '2026-11-05T03:00:00Z', cancellation: null, version: 0 }
  const completion = () => ({ periodEnded: false, finalReport: false, companyEvaluation: false, lecturerEvaluation: false })
  return [
    { ...base, id: 501, code: 'TT-2026-0501', student: { id: 1, fullName: 'Trần Thị Bảo Ngọc', studentCode: '2212345', className: 'MT22KH03' }, lecturer: null, lecturerNeeded: true, completion: completion() },
    { ...base, id: 502, code: 'TT-2026-0502', student: { id: 11, fullName: 'Lê Minh Khang', studentCode: '2212346', className: 'MT22KH03' }, lecturer: { id: 21, name: 'TS. Lê Hoàng Phúc' }, lecturerNeeded: false, completion: completion() },
  ]
}
const problem = (code, detail) => HttpResponse.json({ status: 409, code, detail }, { status: 409 })
export function placementHandlers(state) {
  function scoped() {
    return state.placements.filter((p) => state.session?.role === 'COORDINATOR' ||
      state.session?.role === 'STUDENT' && p.student.id === state.session.id && p.term.status === 'OPEN' ||
      state.session?.role === 'LECTURER' && p.lecturer?.id === state.session.id ||
      state.session?.role === 'COMPANY' && p.company.id === state.session.companyId)
  }
  return [
    http.get('/api/v1/placements/companies', () => HttpResponse.json([{ id: 1, name: 'Công ty TNHH Công nghệ Lá Me' }])),
    http.get('/api/v1/placements', ({ request }) => {
      const params = new URL(request.url).searchParams
      const items = scoped().filter((p) => (!params.get('termId') || p.term.id === Number(params.get('termId'))) &&
        (!params.get('status') || p.status === params.get('status')) &&
        (!params.get('companyId') || p.company.id === Number(params.get('companyId'))) &&
        (!params.get('lecturerId') || p.lecturer?.id === Number(params.get('lecturerId'))) &&
        (params.get('lecturerNeeded') !== 'true' || p.lecturerNeeded && ['APPROVED', 'IN_PROGRESS'].includes(p.status)) &&
        (params.get('attention') !== 'true' || p.completion.periodEnded && ['APPROVED', 'IN_PROGRESS'].includes(p.status)) &&
        (params.get('evaluationDue') !== 'true' || ['APPROVED', 'IN_PROGRESS'].includes(p.status) &&
          !p.completion[state.session?.role === 'COMPANY' ? 'companyEvaluation' : 'lecturerEvaluation']) &&
        (!params.get('q') || `${p.student.fullName} ${p.student.studentCode} ${p.code} ${p.posting.name}`.toLowerCase().includes(params.get('q').toLowerCase())))
      const page = Number(params.get('page') ?? 0), size = Number(params.get('size') ?? 20)
      return HttpResponse.json({ items: items.slice(page * size, (page + 1) * size), total: items.length, page, size })
    }),
    http.get('/api/v1/placements/:id', ({ params }) => {
      const p = scoped().find((p) => p.id === Number(params.id))
      return p ? HttpResponse.json(p) : HttpResponse.json({ status: 404, code: 'NOT_FOUND' }, { status: 404 })
    }),
    http.get('/api/v1/placements/:id/audit', ({ params }) => HttpResponse.json(state.placementHistory[params.id] ?? [])),
    http.put('/api/v1/placements/:id/lecturer', async ({ request, params }) => {
      const p = state.placements.find((p) => p.id === Number(params.id)), body = await request.json()
      if (p.version !== body.version) return problem('STALE_STATE', 'Dữ liệu đã thay đổi. Vui lòng tải lại.')
      const lecturer = state.lecturers.find((l) => l.id === body.lecturerId)
      p.lecturer = { id: lecturer.id, name: lecturer.fullName }; p.lecturerNeeded = false; p.version++
      const history = state.placementHistory[p.id] ??= []
      history.unshift({ id: history.length + 1, action: 'LECTURER_ASSIGNED', actor: state.session.fullName, at: '2026-11-05T04:00:00Z' })
      return HttpResponse.json(p)
    }),
    http.post('/api/v1/placements/:id/cancel', async ({ request, params }) => {
      const p = state.placements.find((p) => p.id === Number(params.id)), body = await request.json()
      if (p.version !== body.version) return problem('STALE_STATE', 'Dữ liệu đã thay đổi. Vui lòng tải lại.')
      p.status = 'CANCELLED'; p.cancellation = { at: '2026-11-05T05:00:00Z', by: state.session.fullName, reason: body.reason }; p.version++
      const history = state.placementHistory[p.id] ??= []
      history.unshift({ id: history.length + 1, action: 'PLACEMENT_CANCELLED', actor: state.session.fullName, reason: body.reason, at: p.cancellation.at })
      return HttpResponse.json(p)
    }),
  ]
}
