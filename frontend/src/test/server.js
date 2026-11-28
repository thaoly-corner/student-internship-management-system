// MSW is a TEST TOOL ONLY (ARCHITECTURE.md 1): it stands in for the API so components can be tested in
// isolation. It is never shipped and proves nothing about server-side security; the backend tests do that.
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { placementHandlers, seedPlacements } from './placementsFixture.js'
import { termHandlers, seedTerms } from './termsFixture.js'
import { documentHandlers, seedDocuments } from './documentsFixture.js'
import { milestoneHandlers, seedMilestones, seedTemplate } from './milestonesFixture.js'
import { progressHandlers, seedProgress } from './progressFixture.js'
import { cancellationHandlers } from './cancellationsFixture.js'
import { postingHandlers, seedPostings } from './postingsFixture.js'
import { applicationHandlers, seedApplications } from './applicationsFixture.js'
import { evaluationHandlers } from './evaluationsFixture.js'

export const PASSWORD = 'Thu-nghiem-2026'
export const ACCOUNTS = {
  'dn.test@sims.example.edu': { id: 3, email: 'dn.test@sims.example.edu', fullName: 'Nguyễn Văn Tài', role: 'COMPANY', companyId: 1, companyName: 'Công ty TNHH Công nghệ Lá Me' },
  'sv.test@sims.example.edu': { id: 1, email: 'sv.test@sims.example.edu', fullName: 'Trần Thị Bảo Ngọc', role: 'STUDENT' },
  'dpv.test@sims.example.edu': { id: 2, email: 'dpv.test@sims.example.edu', fullName: 'ThS. Phạm Thu Hà', role: 'COORDINATOR' },
  'gv.test@sims.example.edu': { id: 21, email: 'gv.test@sims.example.edu', fullName: 'TS. Lê Hoàng Phúc', role: 'LECTURER' },
}

export const LECTURERS = [{ id: 21, fullName: 'TS. Lê Hoàng Phúc' }, { id: 22, fullName: 'TS. Nguyễn Thị Mai' }]

export const PROFILE = {
  studentCode: '2212345', fullName: 'Trần Thị Bảo Ngọc', email: 'sv.test@sims.example.edu', className: 'MT22KH03',
  major: 'Khoa học Máy tính', phone: null, skills: 'Java', version: 0,
}

export const state = {
  session: null, failLogout: false, profile: { ...PROFILE }, profileSaves: 0, postings: seedPostings(),
  applications: seedApplications(), lecturers: LECTURERS, supervised: [1], lastDecision: null,
  placements: seedPlacements(), placementHistory: {},
  terms: seedTerms(),
  documents: seedDocuments(), finalReports: [], uploads: 0, serverRefusesType: false,
  milestones: seedMilestones(), template: seedTemplate(), completions: 0,
  progress: seedProgress(), cancellations: [], evaluations: {},
}

const problem = (status, code, title, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title, detail, ...(fieldErrors ? { fieldErrors } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } })

export const handlers = [
  http.get('/api/v1/placements/mine/results', () => HttpResponse.json(state.placements.filter((p) => p.student.id === state.session?.id).map((p) => ({ id: p.id, code: p.code, status: p.status, termOpen: p.term?.status !== 'CLOSED' })))),
  http.get('/api/v1/placements/:id/result', () => HttpResponse.json({ code: 'RESULT_NOT_AVAILABLE', detail: 'Kết quả thực tập chưa được công bố.' }, { status: 409 })),
  http.get('/api/v1/placements/:id/trace', () => HttpResponse.json([])),
  http.get('/api/v1/placements/:id/trace/steps', ({ params }) => {
    const p = state.placements.find((item) => item.id === Number(params.id))
    if (!p) return new HttpResponse(null, { status: 404 })
    const company = state.session?.role === 'COMPANY'
    const approved = { code: p.code, approvedAt: '2026-11-01T02:00:00Z', approvedBy: 'ThS. Phạm Thu Hà', company: p.company?.name, posting: p.posting?.name,
      lecturer: p.lecturer?.name ?? null, startDate: p.startDate, plannedEndDate: p.plannedEndDate }
    const outcome = { status: p.status, completedAt: p.status === 'COMPLETED' ? '2027-02-20T02:00:00Z' : null,
      cancelledAt: p.cancellation?.at ?? null, cancelledBy: company ? null : p.cancellation?.by ?? null, cancellationReason: company ? null : p.cancellation?.reason ?? null }
    const evaluation = (done) => done ? { status: 'SUBMITTED', submittedAt: '2027-02-16T02:00:00Z' } : { status: 'NONE', submittedAt: null }
    if (company) return HttpResponse.json({ student: null, application: null, approved, progress: null, report: null,
      companyEvaluation: evaluation(p.completion?.companyEvaluation), lecturerEvaluation: null, outcome })
    return HttpResponse.json({
      student: { fullName: p.student.fullName, studentCode: p.student.studentCode, className: 'MT22KH03' },
      application: { submittedAt: '2026-10-20T02:00:00Z', decidedAt: '2026-11-01T02:00:00Z', decidedBy: 'ThS. Phạm Thu Hà' },
      approved, progress: { updates: 3, comments: 2, milestonesCompleted: 1, milestonesTotal: 5 },
      report: p.completion?.finalReport ? { currentVersion: 2, submittedAt: '2027-02-10T02:00:00Z', fileId: 9100, fileName: 'bao-cao-cuoi-ky.pdf' }
        : { currentVersion: null, submittedAt: null, fileId: null, fileName: null },
      companyEvaluation: evaluation(p.completion?.companyEvaluation), lecturerEvaluation: evaluation(p.completion?.lecturerEvaluation), outcome })
  }),
  http.get('/api/v1/placements/:id/completion', ({ params }) => {
    const p = state.placements.find((item) => item.id === Number(params.id))
    return p ? HttpResponse.json({ status: p.status, plannedEndDate: p.plannedEndDate, periodOverride: 'NONE',
      periodEnded: false, finalReport: false, companyEvaluation: false, lecturerEvaluation: false, ...p.completion }) : new HttpResponse(null, { status: 404 })
  }),
  http.get('/api/v1/auth/csrf', () => {
    document.cookie = 'XSRF-TOKEN=test-token; path=/'
    return new HttpResponse(null, { status: 204 })
  }),
  http.get('/api/v1/auth/me', () => state.session
    ? HttpResponse.json(state.session)
    : problem(401, 'UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn', 'Vui lòng đăng nhập lại để tiếp tục.')),
  http.post('/api/v1/auth/login', async ({ request }) => {
    if (request.headers.get('X-XSRF-TOKEN') !== 'test-token') {
      return problem(403, 'CSRF', 'Phiên làm việc không hợp lệ', 'Vui lòng tải lại trang rồi thử lại.')
    }
    const { email, password } = await request.json()
    const account = ACCOUNTS[email.toLowerCase()]
    if (!account || password !== PASSWORD) {
      return problem(401, 'INVALID_CREDENTIALS', 'Không đăng nhập được', 'Email hoặc mật khẩu không đúng.')
    }
    state.session = account
    return HttpResponse.json(account)
  }),
  http.post('/api/v1/auth/logout', () => {
    if (state.failLogout) return HttpResponse.error()
    state.session = null
    return new HttpResponse(null, { status: 204 })
  }),
]

// S-02 contract, mirroring the backend: 2212346 / sv.khang@… are taken; a stale version is refused.
handlers.push(
  http.get('/api/v1/me/student-profile', () => state.session?.role === 'STUDENT'
    ? HttpResponse.json(state.profile)
    : problem(403, 'FORBIDDEN', 'Không có quyền truy cập', 'Bạn không có quyền thực hiện thao tác này.')),
  http.put('/api/v1/me/student-profile', async ({ request }) => {
    const body = await request.json()
    if (body.version !== state.profile.version) {
      return problem(409, 'STALE_STATE', 'Hồ sơ đã thay đổi', 'Hồ sơ đã được người khác cập nhật. Vui lòng tải lại.')
    }
    const fieldErrors = []
    if (body.studentCode === '2212346') fieldErrors.push({ field: 'studentCode', code: 'DUPLICATE', message: 'Mã số sinh viên đã được sử dụng.' })
    if (body.email.toLowerCase() === 'sv.khang@sims.example.edu') fieldErrors.push({ field: 'email', code: 'DUPLICATE', message: 'Email đã được sử dụng.' })
    if (fieldErrors.length) return problem(422, 'VALIDATION', 'Dữ liệu chưa hợp lệ', 'Vui lòng kiểm tra các trường được đánh dấu.', fieldErrors)
    state.profileSaves += 1
    state.profile = { ...body, version: state.profile.version + 1 }
    state.session = { ...state.session, email: body.email, fullName: body.fullName }
    return HttpResponse.json(state.profile)
  }),
)

handlers.push(...applicationHandlers(state), ...postingHandlers(state))

handlers.push(...cancellationHandlers(state))
handlers.push(...evaluationHandlers(state))
handlers.push(...placementHandlers(state))
handlers.push(...termHandlers(state))
handlers.push(...documentHandlers(state))
handlers.push(...milestoneHandlers(state))
handlers.push(...progressHandlers(state))
export const server = setupServer(...handlers)
