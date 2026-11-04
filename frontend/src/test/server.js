// MSW is a TEST TOOL ONLY (ARCHITECTURE.md 1): it stands in for the API so components can be tested in
// isolation. It is never shipped and proves nothing about server-side security; the backend tests do that.
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'

export const PASSWORD = 'Thu-nghiem-2026'
export const ACCOUNTS = {
  'sv.test@sims.example.edu': { id: 1, email: 'sv.test@sims.example.edu', fullName: 'Trần Thị Bảo Ngọc', role: 'STUDENT' },
  'dpv.test@sims.example.edu': { id: 2, email: 'dpv.test@sims.example.edu', fullName: 'ThS. Phạm Thu Hà', role: 'COORDINATOR' },
}

export const state = { session: null, failLogout: false }

const problem = (status, code, title, detail, fieldErrors) =>
  HttpResponse.json({ status, code, title, detail, ...(fieldErrors ? { fieldErrors } : {}) },
    { status, headers: { 'Content-Type': 'application/problem+json' } })

export const handlers = [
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

export const server = setupServer(...handlers)
