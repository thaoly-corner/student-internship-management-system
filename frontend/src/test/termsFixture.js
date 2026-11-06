// K-08 component-test data only. TermManagementApiTest verifies PostgreSQL and server permissions.
import { http, HttpResponse } from 'msw'

export function seedTerms() {
  const dates = { startDate: '2026-08-03', endDate: '2027-01-15', applicationOpenDate: '2026-06-01', applicationCloseDate: '2026-11-30', status: 'OPEN', version: 0 }
  return [{ ...dates, id: 10, name: 'HK1 2026–2027' }, { ...dates, id: 99, name: 'Kỳ vừa đóng (thử)' }]
}
const problem = (status, code, detail, fieldErrors) => HttpResponse.json({ status, code, detail, ...(fieldErrors ? { fieldErrors } : {}) }, { status })
export function termHandlers(state) {
  function validateName(body, id) {
    return state.terms.some((t) => t.name === body.name && t.id !== id)
      ? problem(422, 'VALIDATION', 'Vui lòng kiểm tra các trường được đánh dấu.', [{ field: 'name', code: 'DUPLICATE', message: 'Tên kỳ thực tập đã được sử dụng.' }]) : null
  }
  return [
    http.get('/api/v1/terms', ({ request }) => {
      const status = new URL(request.url).searchParams.get('status')
      return HttpResponse.json(state.terms.filter((t) => (!status || t.status === status) &&
        (!['STUDENT', 'COMPANY'].includes(state.session?.role) || t.status === 'OPEN')))
    }),
    http.get('/api/v1/terms/:id', ({ params }) => {
      const t = state.terms.find((t) => t.id === Number(params.id))
      return t ? HttpResponse.json(t) : problem(404, 'NOT_FOUND', 'Không tìm thấy kỳ thực tập.')
    }),
    http.post('/api/v1/terms', async ({ request }) => {
      const body = await request.json(), error = validateName(body)
      if (error) return error
      const term = { ...body, id: Math.max(...state.terms.map((t) => t.id), 0) + 1, status: 'OPEN', version: 0 }
      state.terms.push(term); return HttpResponse.json(term, { status: 201 })
    }),
    http.put('/api/v1/terms/:id', async ({ request, params }) => {
      const term = state.terms.find((t) => t.id === Number(params.id)), body = await request.json()
      if (term.version !== body.version) return problem(409, 'STALE_STATE', 'Dữ liệu đã thay đổi. Vui lòng tải lại.')
      const error = validateName(body, term.id); if (error) return error
      Object.assign(term, body, { version: term.version + 1 }); return HttpResponse.json(term)
    }),
    http.post('/api/v1/terms/:id/:action', async ({ params, request }) => {
      const term = state.terms.find((t) => t.id === Number(params.id)), body = await request.json()
      if (term.version !== body.version) return problem(409, 'STALE_STATE', 'Dữ liệu đã thay đổi. Vui lòng tải lại.')
      term.status = params.action === 'open' ? 'OPEN' : 'CLOSED'; term.version++
      state.postings.filter((p) => p.term.id === term.id).forEach((p) => { p.term = { ...p.term, status: term.status } })
      return HttpResponse.json(term)
    }),
  ]
}
