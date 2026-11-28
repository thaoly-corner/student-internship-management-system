import { beforeEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, server, state } from '../../test/server.js'

beforeEach(() => { state.session = ACCOUNTS['dn.test@sims.example.edu'] })

describe('Đánh giá thực tập', () => {
  it('FR-04: a Lecturer opening a placement that is not assigned to them gets X-02, not the form', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    renderApp('/gv/thuc-tap/501/danh-gia')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Nộp đánh giá' })).not.toBeInTheDocument()
  })

  it('saves an incomplete draft, refuses incomplete and invalid submissions, then submits and locks', async () => {
    const user = userEvent.setup()
    renderApp('/dn/thuc-tap/501/danh-gia')
    const scores = await screen.findAllByLabelText('Điểm')
    expect(within(screen.getByRole('navigation', { name: 'Đường dẫn' })).getByText('Trần Thị Bảo Ngọc')).toBeInTheDocument()
    await user.type(scores[0], '8,5')
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    expect(await screen.findByText('Đã lưu bản nháp.')).toBeInTheDocument()
    expect(state.evaluations['501-COMPANY'].criteria[0].score).toBe(8.5)
    expect(state.evaluations['501-COMPANY'].criteria[1].score).toBeNull()
    await user.click(screen.getByRole('button', { name: 'Nộp đánh giá' }))
    expect(await screen.findByText('Vui lòng chấm điểm tất cả tiêu chí trước khi nộp.')).toBeInTheDocument()
    await user.type(scores[1], '11')
    await user.click(screen.getByRole('button', { name: 'Nộp đánh giá' }))
    expect(await screen.findByText('Điểm phải từ 0 đến 10, tối đa một chữ số thập phân.')).toBeInTheDocument()
    await user.clear(scores[1]); await user.type(scores[1], '9')
    await user.click(screen.getByRole('button', { name: 'Nộp đánh giá' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Nộp đánh giá' }))
    expect(await screen.findByText('Đã nộp đánh giá.')).toBeInTheDocument()
    expect(scores[0]).toBeDisabled()
  })
  it('loads an existing draft with its scores', async () => {
    state.evaluations['501-COMPANY'] = { id: 10, version: 1, status: 'DRAFT', comments: 'Nhận xét chung', criteria: [{ id: 1, code: 'ONE', label: 'Chuyên môn', score: 7.5, comment: 'Tốt' }] }
    renderApp('/dn/thuc-tap/501/danh-gia')
    expect(await screen.findByLabelText('Điểm')).toHaveValue('7.5')
    expect(screen.getByLabelText('Nhận xét chung')).toHaveValue('Nhận xét chung')
  })
  it('asks before leaving with unsaved scores, and not after they are saved', async () => {
    const user = userEvent.setup()
    renderApp('/dn/thuc-tap/501/danh-gia')
    const scores = await screen.findAllByLabelText('Điểm')
    await user.type(scores[0], '8')
    await user.click(screen.getByRole('link', { name: 'Tổng quan' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('Rời trang khi chưa lưu?')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Ở lại' }))
    expect(screen.getAllByLabelText('Điểm')[0]).toHaveValue('8')
    await user.click(screen.getByRole('button', { name: 'Lưu nháp' }))
    expect(await screen.findByText('Đã lưu bản nháp.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Tổng quan' }))
    expect(await screen.findByRole('region', { name: 'Tiến trình thực tập' })).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
  it('refreshes the progress panel after a reopening', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.evaluations['501-COMPANY'] = { id: 10, version: 1, status: 'SUBMITTED', submittedAt: '2026-11-13T03:00:00Z', criteria: [] }
    let submitted = true
    server.use(
      http.get('/api/v1/placements/:id/completion', () => HttpResponse.json({ status: 'IN_PROGRESS', periodOverride: 'NONE',
        periodEnded: false, finalReport: false, companyEvaluation: submitted, lecturerEvaluation: false })),
      http.post('/api/v1/placements/:id/evaluations/:type/reopen', () => {
        submitted = false
        state.evaluations['501-COMPANY'] = { ...state.evaluations['501-COMPANY'], status: 'DRAFT', version: 2 }
        return HttpResponse.json({})
      }))
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501?muc=thao-tac')
    expect(await screen.findByText('Doanh nghiệp đã nộp đánh giá')).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Mở lại đánh giá' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Lý do mở lại/), 'Cần bổ sung')
    await user.click(within(dialog).getByRole('button', { name: 'Mở lại đánh giá' }))
    expect(await screen.findByText('Doanh nghiệp chưa nộp đánh giá')).toBeInTheDocument()
  })
  it('lets the coordinator reopen a submitted evaluation with a reason', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.evaluations['501-COMPANY'] = { id: 10, version: 1, status: 'SUBMITTED', submittedAt: '2026-11-13T03:00:00Z', criteria: [] }
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501')
    expect(await screen.findByText('Lịch sử thao tác', { selector: 'summary *' })).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Thao tác điều phối', exact: true }))
    // DEC-17: the folded history stays above the tabs on every tab.
    expect(screen.getByText('Lịch sử thao tác', { selector: 'summary *' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Đánh giá', exact: true })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Giảng viên hướng dẫn' })).toBeInTheDocument()
    await user.click(await screen.findByRole('button', { name: 'Mở lại đánh giá' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Mở lại đánh giá' }))
    expect(within(dialog).getByText('Vui lòng nhập lý do.')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/Lý do mở lại/), 'Cần bổ sung')
    await user.click(within(dialog).getByRole('button', { name: 'Mở lại đánh giá' }))
    expect(await screen.findByText('Đã mở lại đánh giá.')).toBeInTheDocument()
    expect(state.evaluations['501-COMPANY'].reopenReason).toBe('Cần bổ sung')
  })
})
