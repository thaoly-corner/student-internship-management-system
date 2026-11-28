// MSW component fixture only; DocumentApiTest verifies real validation, storage, scope and authorization.
import { http, HttpResponse } from 'msw'

export function seedDocuments() {
  return [
    { id: 701, placementId: 501, title: 'Hợp đồng thực tập', uploadedAt: '2026-11-10T02:30:00Z',
      file: { id: 9001, name: 'hop-dong-thuc-tap.pdf', contentType: 'application/pdf', sizeBytes: 482304 } },
  ]
}

const problem = (status, code, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title: 'Dữ liệu chưa hợp lệ', detail, ...(fieldErrors ? { fieldErrors } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } })

const READ_ONLY = 'Thực tập đã hoàn thành hoặc đã hủy nên không thể tải lên hay xóa tài liệu.'
const TITLE_PART = /name="documentTitle"\r\n\r\n([^\r]*)/
const FILE_PART = /name="file"; filename="([^"]*)"/

export function documentHandlers(state) {
  const placement = (id) => state.placements.find((p) => p.id === Number(id))
  const active = (p) => ['APPROVED', 'IN_PROGRESS'].includes(p.status)
  const withoutPlacement = ({ placementId: _ignored, ...rest }) => rest
  return [
    http.get('/api/v1/placements/:id/final-reports', ({ params }) => {
      const p = placement(params.id)
      return HttpResponse.json({ items: state.finalReports, canManage: state.session?.role === 'STUDENT' && active(p) })
    }),
    http.post('/api/v1/placements/:id/final-reports', async ({ request, params }) => {
      const p = placement(params.id)
      if (!active(p)) return problem(409, 'FINAL_REPORT_READ_ONLY', 'Thực tập đã kết thúc.')
      if (state.serverRefusesType) return problem(422, 'VALIDATION', 'Dữ liệu chưa hợp lệ.', [{ field: 'file', code: 'FILE_TYPE', message: 'Chỉ chấp nhận tệp PDF hoặc DOCX.' }])
      const name = FILE_PART.exec(await request.text())?.[1] ?? ''
      const version = state.finalReports.length + 1
      const report = { id: version, version, submittedAt: '2026-11-13T03:00:00Z', file: { id: 9200 + version, name, sizeBytes: 100 } }
      state.finalReports.unshift(report)
      return HttpResponse.json(report, { status: 201 })
    }),
    http.get('/api/v1/placements/:id/documents', ({ params }) => {
      const p = placement(params.id)
      const items = state.documents.filter((d) => d.placementId === p.id).map(withoutPlacement)
      return HttpResponse.json({ items, canManage: state.session?.role === 'STUDENT' && active(p) })
    }),
    http.post('/api/v1/placements/:id/documents', async ({ request, params }) => {
      if (request.headers.get('X-XSRF-TOKEN') !== 'test-token') return problem(403, 'CSRF', 'Vui lòng tải lại trang.')
      const p = placement(params.id)
      if (!active(p)) return problem(409, 'DOCUMENTS_READ_ONLY', READ_ONLY)
      // jsdom's FormData cannot be re-parsed by undici, so the fixture reads the multipart body as text.
      const raw = await request.text()
      const title = TITLE_PART.exec(raw)?.[1] ?? ''
      const name = FILE_PART.exec(raw)?.[1] ?? ''
      if (state.serverRefusesType) {
        return problem(422, 'VALIDATION', 'Vui lòng kiểm tra các trường được đánh dấu.',
          [{ field: 'file', code: 'FILE_TYPE', message: 'Chỉ chấp nhận tệp PDF hoặc DOCX.' }])
      }
      const doc = { id: 800 + state.documents.length, placementId: p.id, title, uploadedAt: '2026-11-13T03:00:00Z',
        file: { id: 9100 + state.documents.length, name, contentType: 'application/pdf', sizeBytes: 2048 } }
      state.documents.unshift(doc)
      state.uploads += 1
      return HttpResponse.json(withoutPlacement(doc), { status: 201 })
    }),
    http.delete('/api/v1/documents/:id', ({ params }) => {
      const doc = state.documents.find((d) => d.id === Number(params.id))
      if (!active(placement(doc.placementId))) return problem(409, 'DOCUMENTS_READ_ONLY', READ_ONLY)
      state.documents = state.documents.filter((d) => d !== doc)
      return new HttpResponse(null, { status: 204 })
    }),
  ]
}
