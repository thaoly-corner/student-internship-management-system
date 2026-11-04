import { describe, expect, it, vi as mock } from 'vitest'
import { http, HttpResponse } from 'msw'
import { server } from '../test/server.js'
import { ApiError, onUnauthorized, request } from './http.js'

describe('http wrapper', () => {
  it('turns a ProblemDetail into an ApiError carrying the Vietnamese message and field errors (FR-66)', async () => {
    server.use(http.post('/api/v1/thu', () => HttpResponse.json({
      status: 422, code: 'VALIDATION', title: 'Dữ liệu chưa hợp lệ', detail: 'Vui lòng kiểm tra các trường được đánh dấu.',
      fieldErrors: [{ field: 'email', code: 'EMAIL_FORMAT', message: 'Email không đúng định dạng.' }],
    }, { status: 422 })))

    const error = await request('/thu', { method: 'POST', body: {} }).catch((caught) => caught)
    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(422)
    expect(error.code).toBe('VALIDATION')
    expect(error.message).toBe('Vui lòng kiểm tra các trường được đánh dấu.')
    expect(error.fieldErrors[0].message).toBe('Email không đúng định dạng.')
  })

  it('sends the XSRF cookie value in the X-XSRF-TOKEN header on mutating requests only', async () => {
    document.cookie = 'XSRF-TOKEN=abc123; path=/'
    const seen = {}
    server.use(
      http.post('/api/v1/thu', ({ request: req }) => { seen.post = req.headers.get('X-XSRF-TOKEN'); return new HttpResponse(null, { status: 204 }) }),
      http.get('/api/v1/thu', ({ request: req }) => { seen.get = req.headers.get('X-XSRF-TOKEN'); return HttpResponse.json({}) }),
    )
    await request('/thu', { method: 'POST', body: {} })
    await request('/thu')
    expect(seen.post).toBe('abc123')
    expect(seen.get).toBeNull()
  })

  it('reports a session that expired mid-use to the registered handler (FR-02)', async () => {
    const handler = mock.fn()
    onUnauthorized(handler)
    server.use(http.get('/api/v1/thu', () => HttpResponse.json({ status: 401, code: 'UNAUTHENTICATED' }, { status: 401 })))
    await expect(request('/thu')).rejects.toMatchObject({ status: 401 })
    expect(handler).toHaveBeenCalledOnce()
    onUnauthorized(null)
  })

  it('reports an unreachable server in Vietnamese', async () => {
    server.use(http.get('/api/v1/thu', () => HttpResponse.error()))
    await expect(request('/thu')).rejects.toMatchObject({ status: 0, message: expect.stringContaining('Không kết nối được máy chủ') })
  })
})
