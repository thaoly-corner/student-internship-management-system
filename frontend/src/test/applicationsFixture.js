// TEST FIXTURE ONLY (MSW). Mirrors the /api/v1/applications contract that ApplicationApiTest and
// ApplicationDecisionApiTest prove on the real backend. It proves nothing about server rules or security.
import { http, HttpResponse } from 'msw'

const term = { id: 10, name: 'HK1 2026–2027', status: 'OPEN' }
const ngoc = {
  id: 1, fullName: 'Trần Thị Bảo Ngọc', email: 'sv.test@sims.example.edu', studentCode: '2212345', className: 'MT22KH03',
  major: 'Khoa học Máy tính', phone: null, skills: 'Java',
}
const khang = {
  id: 7, fullName: 'Lê Minh Khang', email: 'sv.khang@sims.example.edu', studentCode: '2212346', className: 'MT22KH03',
  major: 'Khoa học Máy tính', phone: null, skills: null,
}
export const BR2_MESSAGE = 'Sinh viên đã có thực tập còn hiệu lực trong kỳ HK1 2026–2027 (TT-2026-0001). Không thể duyệt thêm đơn này.'

function record(id, student, postingId, title, status, extra = {}) {
  return {
    id, student, posting: { id: postingId, title, companyName: 'Công ty TNHH Công nghệ Lá Me', status: 'PUBLISHED' }, term,
    submittedAt: `2026-11-0${id - 10}T02:00:00Z`, status, decidedAt: null, decidedByName: null, decisionNote: null,
    withdrawnAt: null, version: 0, blockedBy: null, placement: null, ...extra,
  }
}

export function seedApplications() {
  return [
    record(11, ngoc, 3, 'Thực tập sinh Web', 'PENDING'),
    record(12, khang, 3, 'Thực tập sinh Web', 'PENDING', { blockedBy: 'TT-2026-0001' }),
    record(13, ngoc, 4, 'Thực tập sinh Dữ liệu', 'REJECTED', {
      decidedAt: '2026-11-04T03:00:00Z', decidedByName: 'ThS. Phạm Thu Hà', decisionNote: 'Chưa đủ kỹ năng SQL.',
    }),
  ]
}

const problem = (status, code, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title: '', detail, ...(fieldErrors ? { fieldErrors } : {}) }, { status })

export function applicationHandlers(state) {
  const find = (id) => state.applications.find((a) => a.id === Number(id))
  const queue = () => state.applications.filter((a) => a.status === 'PENDING').map((a) => a.id)
  const studentShape = (a) => ({
    id: a.id, posting: a.posting, term: a.term, submittedAt: a.submittedAt, status: a.status, decidedAt: a.decidedAt,
    decisionNote: a.decisionNote, withdrawnAt: a.withdrawnAt, version: a.version,
  })
  const row = (a) => ({
    id: a.id, student: { id: a.student.id, fullName: a.student.fullName, studentCode: a.student.studentCode },
    posting: a.posting, term: a.term, submittedAt: a.submittedAt, status: a.status, decidedAt: a.decidedAt,
    hasPlacementInTerm: a.status === 'PENDING' && Boolean(a.blockedBy),
  })
  const detail = (a) => {
    const q = queue()
    const index = q.indexOf(a.id)
    const pending = a.status === 'PENDING'
    return {
      ...studentShape(a), decidedByName: a.decidedByName, student: a.student, placement: a.placement,
      posting: { ...a.posting, term: a.term, slots: 2, location: 'TP. Thử Nghiệm', workMode: 'HYBRID', applicationDeadline: '2026-12-01', startDate: '2027-01-04', endDate: '2027-03-26' },
      eligibility: {
        pending, termOpen: true, activePlacementCode: pending ? a.blockedBy : null, slotsFilled: 0, slotsTotal: 2,
        canApprove: pending && !a.blockedBy, refusal: pending && a.blockedBy ? BR2_MESSAGE : null,
      },
      queue: { position: index >= 0 ? index + 1 : null, total: q.length, nextPendingId: q.find((id) => id !== a.id) ?? null },
    }
  }
  const forbidden = () => problem(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này.')
  const notPending = () => problem(409, 'APPLICATION_NOT_PENDING', 'Đơn này không còn ở trạng thái Chờ xét duyệt. Có thể đơn vừa được xử lý; vui lòng tải lại.')

  return [
    http.post('/api/v1/postings/:id/applications', ({ params }) => {
      const posting = state.postings.find((p) => p.id === Number(params.id))
      if (state.applications.some((a) => a.student.id === state.session.id && a.posting.id === posting.id)) {
        return problem(422, 'ALREADY_APPLIED', 'Bạn đã ứng tuyển tin này. Mỗi tin chỉ được ứng tuyển một lần.')
      }
      if (posting.studentBlock) return problem(422, posting.studentBlock.code, posting.studentBlock.message)
      const created = record(20 + state.applications.length, ngoc, posting.id, posting.title, 'PENDING', { submittedAt: '2026-11-05T03:00:00Z' })
      state.applications.push(created)
      return HttpResponse.json(studentShape(created), { status: 201 })
    }),
    http.get('/api/v1/applications/counts', () => {
      const counts = { PENDING: 0, APPROVED: 0, REJECTED: 0, WITHDRAWN: 0 }
      state.applications.forEach((a) => { counts[a.status] += 1 })
      return HttpResponse.json(counts)
    }),
    http.get('/api/v1/applications', ({ request }) => {
      const url = new URL(request.url)
      if (state.session?.role === 'STUDENT') {
        const own = state.applications.filter((a) => a.student.id === state.session.id).map(studentShape)
        return HttpResponse.json({ items: own.slice(0, Number(url.searchParams.get('size') || 50)), page: 0, size: 50, total: own.length })
      }
      const status = url.searchParams.get('status')
      const student = url.searchParams.get('student')?.toLowerCase()
      const items = state.applications
        .filter((a) => !status || a.status === status)
        .filter((a) => !student || a.student.fullName.toLowerCase().includes(student) || a.student.studentCode.includes(student))
        .map(row)
      return HttpResponse.json({ items, page: 0, size: 50, total: items.length })
    }),
    http.get('/api/v1/applications/:id', ({ params }) => {
      const a = find(params.id)
      return a ? HttpResponse.json(detail(a)) : problem(404, 'NOT_FOUND', 'Không tìm thấy trang hoặc dữ liệu yêu cầu.')
    }),
    http.post('/api/v1/applications/:id/withdraw', ({ params }) => {
      const a = find(params.id)
      if (a.status !== 'PENDING') return notPending()
      Object.assign(a, { status: 'WITHDRAWN', withdrawnAt: '2026-11-05T03:00:00Z', version: a.version + 1 })
      return HttpResponse.json(studentShape(a))
    }),
    http.post('/api/v1/applications/:id/approve', async ({ params, request }) => {
      const a = find(params.id)
      const body = await request.json()
      state.lastDecision = { action: 'approve', id: a.id, ...body }
      if (a.status !== 'PENDING') return notPending()
      if (a.blockedBy) return problem(422, 'ACTIVE_PLACEMENT_IN_TERM', BR2_MESSAGE)
      const lecturer = state.lecturers.find((l) => l.id === body.lecturerId)
      Object.assign(a, {
        status: 'APPROVED', decidedAt: '2026-11-05T03:00:00Z', decidedByName: 'ThS. Phạm Thu Hà', decisionNote: body.note,
        version: a.version + 1, placement: { id: 90, code: 'TT-2026-0009', status: 'APPROVED', lecturerName: lecturer?.fullName ?? null },
      })
      return HttpResponse.json(detail(a))
    }),
    http.post('/api/v1/applications/:id/reject', async ({ params, request }) => {
      const a = find(params.id)
      const body = await request.json()
      state.lastDecision = { action: 'reject', id: a.id, ...body }
      if (a.status !== 'PENDING') return notPending()
      Object.assign(a, { status: 'REJECTED', decidedAt: '2026-11-05T03:00:00Z', decidedByName: 'ThS. Phạm Thu Hà', decisionNote: body.note, version: a.version + 1 })
      return HttpResponse.json(detail(a))
    }),
    http.get('/api/v1/lecturers', () => (state.session?.role === 'COORDINATOR' ? HttpResponse.json(state.lecturers) : forbidden())),
    http.get('/api/v1/students/:id/profile', ({ params }) => {
      const student = [ngoc, khang].find((s) => s.id === Number(params.id))
      if (!student) return problem(404, 'NOT_FOUND', 'Không tìm thấy trang hoặc dữ liệu yêu cầu.')
      if (state.session?.role === 'LECTURER' && !state.supervised.includes(student.id)) return forbidden()
      return HttpResponse.json(student)
    }),
  ]
}

/** The Student-only part of a posting response, as PostingController builds it. */
export function studentView(state, posting) {
  const mine = state.applications.find((a) => a.student.id === state.session?.id && a.posting.id === posting.id)
  if (mine) {
    return {
      myApplication: { id: mine.id, status: mine.status, submittedAt: mine.submittedAt },
      applyBlockCode: 'ALREADY_APPLIED', applyBlock: 'Bạn đã ứng tuyển tin này. Mỗi tin chỉ được ứng tuyển một lần.',
    }
  }
  return { myApplication: null, applyBlockCode: posting.studentBlock?.code ?? null, applyBlock: posting.studentBlock?.message ?? null }
}
