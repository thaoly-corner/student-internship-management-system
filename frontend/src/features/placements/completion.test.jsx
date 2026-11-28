import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, server, state } from '../../test/server.js'

beforeEach(() => { state.session = ACCOUNTS['dpv.test@sims.example.edu'] })
const setup = (values) => {
  server.use(http.get('/api/v1/placements/:id/completion', () => HttpResponse.json({ status: 'IN_PROGRESS', periodOverride: 'NONE',
    periodEnded: true, finalReport: true, companyEvaluation: true, lecturerEvaluation: true, ...values })))
  renderApp('/dpv/thuc-tap/501')
}
describe('Điều kiện hoàn tất', () => {
  it.each([
    ['finalReport', 'Sinh viên chưa nộp báo cáo cuối kỳ'],
    ['companyEvaluation', 'Doanh nghiệp chưa nộp đánh giá'],
    ['lecturerEvaluation', 'Giảng viên chưa nộp đánh giá'],
    ['periodEnded', 'Thời gian thực tập chưa kết thúc'],
  ])('shows the missing %s', async (field, message) => {
    setup({ [field]: false })
    expect(await screen.findByText(message)).toBeInTheDocument()
  })
  it('shows all satisfied and the coordinator override', async () => {
    setup({ periodOverride: 'ENDED' })
    const panel = await screen.findByRole('region', { name: 'Tiến trình thực tập' })
    expect(await within(panel).findByText('Giảng viên đã nộp đánh giá')).toBeInTheDocument()
    expect(within(panel).getByText('Quyết định thời hạn: Đã kết thúc')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Cập nhật quyết định thời hạn' })).toBeDisabled()
  })
  it('sends the current version when a refused period change is tried again', async () => {
    const sent = []
    server.use(http.put('/api/v1/placements/:id/period-override', async ({ request }) => {
      sent.push((await request.json()).version)
      if (sent.length === 1) {
        state.placements[0].version += 1 // another change happened in the meantime
        return HttpResponse.json({ code: 'STALE_STATE', detail: 'Dữ liệu đã thay đổi.' }, { status: 409 })
      }
      return HttpResponse.json({})
    }))
    const before = state.placements[0].version
    const user = userEvent.setup()
    setup({ periodEnded: false })
    const panel = await screen.findByRole('region', { name: 'Tiến trình thực tập' })
    await user.selectOptions(await within(panel).findByLabelText('Quyết định thời hạn'), 'NOT_ENDED')
    await user.click(within(panel).getByRole('button', { name: 'Cập nhật quyết định thời hạn' }))
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Lý do/), 'Gia hạn')
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Xác nhận' }))
    await waitFor(() => expect(sent).toEqual([before, before + 1]))
  })
  it('disables "Đã kết thúc" before the start date and explains why (PA-35)', async () => {
    state.placements[0].startDate = '2099-01-05'
    setup({ status: 'APPROVED', periodEnded: false })
    const panel = await screen.findByRole('region', { name: 'Tiến trình thực tập' })
    expect(await within(panel).findByRole('option', { name: 'Đã kết thúc' })).toBeDisabled()
    expect(within(panel).getByRole('option', { name: 'Chưa kết thúc' })).toBeEnabled()
    expect(within(panel).getByText('Chỉ chọn được "Đã kết thúc" từ ngày bắt đầu thực tập (05/01/2099).')).toBeInTheDocument()
  })
  it('allows "Đã kết thúc" once the placement has started', async () => {
    setup({ periodEnded: false })
    const panel = await screen.findByRole('region', { name: 'Tiến trình thực tập' })
    expect(await within(panel).findByRole('option', { name: 'Đã kết thúc' })).toBeEnabled()
    expect(within(panel).queryByText(/Chỉ chọn được "Đã kết thúc"/)).not.toBeInTheDocument()
  })
})
