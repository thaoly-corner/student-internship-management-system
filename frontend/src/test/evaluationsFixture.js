import { http, HttpResponse } from 'msw'

const criteria = (type) => [
  { id: type === 'COMPANY' ? 1 : 3, code: 'ONE', label: 'Chuyên môn', score: null, comment: null },
  { id: type === 'COMPANY' ? 2 : 4, code: 'TWO', label: 'Thái độ', score: null, comment: null },
]
export function evaluationHandlers(state) {
  function view(id, type) {
    const placement = state.placements.find((p) => p.id === Number(id))
    const record = state.evaluations[`${id}-${type}`] ?? { id: null, version: null, status: 'DRAFT', submittedAt: null, comments: null, criteria: criteria(type) }
    return { ...record, type, canEdit: state.session?.role === type && record.status === 'DRAFT' && ['APPROVED', 'IN_PROGRESS'].includes(placement.status),
      canReopen: state.session?.role === 'COORDINATOR' && record.status === 'SUBMITTED' && ['APPROVED', 'IN_PROGRESS'].includes(placement.status) }
  }
  async function write(request, params, submit) {
    const body = await request.json()
    const old = view(params.id, params.type)
    const record = { ...old, id: old.id ?? 50, version: (old.version ?? -1) + 1, comments: body.comments,
      status: submit ? 'SUBMITTED' : 'DRAFT', submittedAt: submit ? '2026-11-13T03:00:00Z' : null,
      criteria: old.criteria.map((c) => ({ ...c, score: body.scores.find((s) => s.criterionId === c.id)?.score ?? null,
        comment: body.scores.find((s) => s.criterionId === c.id)?.comment ?? null })) }
    state.evaluations[`${params.id}-${params.type}`] = record
    return HttpResponse.json(view(params.id, params.type))
  }
  return [
    http.get('/api/v1/placements/:id/evaluations/:type', ({ params }) => HttpResponse.json(view(params.id, params.type))),
    http.put('/api/v1/placements/:id/evaluations/:type', ({ request, params }) => write(request, params, false)),
    http.post('/api/v1/placements/:id/evaluations/:type/submit', ({ request, params }) => write(request, params, true)),
    http.post('/api/v1/placements/:id/evaluations/:type/reopen', async ({ request, params }) => {
      const body = await request.json()
      const record = state.evaluations[`${params.id}-${params.type}`]
      state.evaluations[`${params.id}-${params.type}`] = { ...record, status: 'DRAFT', submittedAt: null, version: record.version + 1, reopenReason: body.reason }
      return HttpResponse.json(view(params.id, params.type))
    }),
  ]
}
