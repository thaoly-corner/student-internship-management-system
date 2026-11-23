import { beforeEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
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
    const panel = await screen.findByRole('region', { name: 'Điều kiện hoàn tất thực tập' })
    expect(await within(panel).findByText('Giảng viên đã nộp đánh giá')).toBeInTheDocument()
    expect(within(panel).getByText('Quyết định thời hạn: Đã kết thúc')).toBeInTheDocument()
    expect(within(panel).getByRole('button', { name: 'Cập nhật quyết định thời hạn' })).toBeDisabled()
  })
})
