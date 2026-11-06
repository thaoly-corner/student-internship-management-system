// TEST FIXTURE ONLY (MSW). Mirrors the /api/v1/postings contract that PostingApiTest proves on the real backend.
import { http, HttpResponse } from 'msw'
import { studentView } from './applicationsFixture.js'

const term = { id: 10, name: 'HK1 2026–2027', status: 'OPEN' }
const laMe = { id: 1, name: 'Công ty TNHH Công nghệ Lá Me' }

function base(id, title, status, extra = {}) {
  return {
    id, title, company: laMe, term, description: 'Mô tả công việc mẫu.', requirements: 'Java, SQL', slots: 2,
    location: 'TP. Thử Nghiệm', workMode: 'HYBRID', applicationDeadline: '2026-12-01', startDate: '2027-01-04',
    endDate: '2027-03-26', status, rejectionReason: null, submittedAt: `2026-11-0${id}T02:00:00Z`, decidedAt: null,
    decidedByName: null, version: 0, ...extra,
  }
}

export function seedPostings() {
  return [
    base(1, 'Thực tập sinh Backend', 'PENDING'),
    base(2, 'Thực tập sinh Kiểm thử', 'PENDING'),
    base(3, 'Thực tập sinh Web', 'PUBLISHED', { decidedAt: '2026-11-04T03:00:00Z', decidedByName: 'ThS. Phạm Thu Hà' }),
    base(4, 'Thực tập sinh Dữ liệu', 'REJECTED', { rejectionReason: 'Thiếu mô tả nhiệm vụ.', decidedAt: '2026-11-04T03:00:00Z' }),
  ]
}

const problem = (status, code, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title: '', detail, ...(fieldErrors ? { fieldErrors } : {}) }, { status })

export function postingHandlers(state) {
  const pendingQueue = () => state.postings.filter((p) => p.status === 'PENDING').map((p) => p.id)
  const withMeta = (p) => {
    const editable = state.session?.role === 'COMPANY' && (p.status === 'PENDING' || p.status === 'REJECTED')
    if (state.session?.role === 'STUDENT') return { ...p, editable: false, queue: null, student: studentView(state, p) }
    if (state.session?.role !== 'COORDINATOR') return { ...p, editable, queue: null }
    const queue = pendingQueue()
    const index = queue.indexOf(p.id)
    return { ...p, editable, queue: { position: index >= 0 ? index + 1 : null, total: queue.length, nextPendingId: queue.find((qid) => qid !== p.id) ?? null } }
  }
  const find = (id) => state.postings.find((p) => p.id === Number(id))

  return [
    http.get('/api/v1/postings/counts', ({ request }) => {
      const counts = { PENDING: 0, PUBLISHED: 0, REJECTED: 0, CLOSED: 0 }
      const termId = new URL(request.url).searchParams.get('termId')
      state.postings.filter((p) => !termId || p.term.id === Number(termId)).forEach((p) => { counts[p.status] += 1 })
      return HttpResponse.json(counts)
    }),
    http.get('/api/v1/postings', ({ request }) => {
      const url = new URL(request.url)
      const status = url.searchParams.get('status')
      const termId = url.searchParams.get('termId')
      if (state.session?.role === 'STUDENT') { // FR-13 plus the FR-17 filters, as the server applies them
        const q = url.searchParams.get('q')?.toLowerCase()
        const workMode = url.searchParams.get('workMode')
        const items = state.postings.filter((p) => p.status === 'PUBLISHED' && p.term.status === 'OPEN')
          .filter((p) => !termId || p.term.id === Number(termId))
          .filter((p) => !q || p.title.toLowerCase().includes(q))
          .filter((p) => !workMode || p.workMode === workMode)
          .map(withMeta)
        return HttpResponse.json({ items, page: 0, size: 50, total: items.length })
      }
      const items = state.postings.filter((p) => (!status || p.status === status) && (!termId || p.term.id === Number(termId)))
      return HttpResponse.json({ items, page: 0, size: 50, total: items.length })
    }),
    http.get('/api/v1/postings/:id', ({ params }) => {
      const p = find(params.id)
      return p ? HttpResponse.json(withMeta(p)) : problem(404, 'NOT_FOUND', 'Không tìm thấy trang hoặc dữ liệu yêu cầu.')
    }),
    http.post('/api/v1/postings', async ({ request }) => {
      const body = await request.json()
      if (body.termId === 99) {
        return problem(422, 'VALIDATION', 'Vui lòng kiểm tra các trường được đánh dấu.', [{ field: 'termId', code: 'TERM_CLOSED', message: 'Kỳ thực tập này đã đóng, không nhận tin mới.' }])
      }
      const created = base(state.postings.length + 1, body.title, 'PENDING', { ...body, term, company: laMe })
      state.postings.push(created)
      return HttpResponse.json(withMeta(created), { status: 201 })
    }),
    http.put('/api/v1/postings/:id', async ({ params, request }) => {
      const p = find(params.id)
      const body = await request.json()
      Object.assign(p, body, { term, status: 'PENDING', rejectionReason: null, version: p.version + 1 })
      return HttpResponse.json(withMeta(p))
    }),
    http.post('/api/v1/postings/:id/publish', ({ params }) => {
      const p = find(params.id)
      if (p.status !== 'PENDING') return problem(409, 'POSTING_NOT_PENDING', 'Tin này không còn ở trạng thái Chờ duyệt. Có thể người khác vừa xử lý; vui lòng tải lại.')
      Object.assign(p, { status: 'PUBLISHED', decidedAt: '2026-11-05T03:00:00Z', decidedByName: 'ThS. Phạm Thu Hà', version: p.version + 1 })
      return HttpResponse.json(withMeta(p))
    }),
    http.post('/api/v1/postings/:id/reject', async ({ params, request }) => {
      const p = find(params.id)
      const { reason } = await request.json()
      Object.assign(p, { status: 'REJECTED', rejectionReason: reason, decidedAt: '2026-11-05T03:00:00Z', version: p.version + 1 })
      return HttpResponse.json(withMeta(p))
    }),
    http.post('/api/v1/postings/:id/close', async ({ params, request }) => {
      const p = find(params.id), body = await request.json()
      if (body.version !== p.version) return problem(409, 'STALE_STATE', 'Dữ liệu đã thay đổi. Vui lòng tải lại.')
      if (p.status !== 'PUBLISHED') return problem(409, 'POSTING_NOT_PUBLISHED_FOR_CLOSE', 'Chỉ đóng được tin đang ở trạng thái Đã đăng.')
      p.status = 'CLOSED'; p.version++
      return HttpResponse.json(withMeta(p))
    }),
  ]
}
