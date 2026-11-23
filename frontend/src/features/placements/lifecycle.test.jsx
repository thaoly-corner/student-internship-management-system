import { beforeEach, describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, server, state } from '../../test/server.js'

beforeEach(() => { state.session = ACCOUNTS['sv.test@sims.example.edu'] })
describe('Lịch sử và kết quả', () => {
  it('shows unpublished result before completion and scores after completion for the same placement', async () => {
    state.placements[0].status = 'IN_PROGRESS'
    const first = renderApp('/sv/thuc-tap')
    expect(await screen.findByText('Tổng hợp kết quả hiển thị khi thực tập hoàn thành.')).toBeInTheDocument()
    expect(screen.queryByText(/Kết quả tổng hợp/)).not.toBeInTheDocument()
    first.unmount()
    state.placements[0].status = 'COMPLETED'
    server.use(http.get('/api/v1/placements/501/result', () => HttpResponse.json({ companyMean: 7, lecturerMean: 7.5, overall: 7.3 })))
    renderApp('/sv/thuc-tap')
    expect(await screen.findByRole('row', { name: 'Kết quả tổng hợp 7,3' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: 'Điểm doanh nghiệp (trung bình) 7,0' })).toBeInTheDocument()
  })
  it('opens the timeline and displays events in the order returned by the API', async () => {
    server.use(http.get('/api/v1/placements/501/trace', () => HttpResponse.json([
      { id: 'a', action: 'APPLICATION_SUBMITTED', at: '2026-11-01T00:00:00Z', actor: 'Sinh viên' },
      { id: 'b', action: 'PLACEMENT_CREATED', at: '2026-11-02T00:00:00Z', actor: 'Điều phối viên' },
    ])))
    const user = userEvent.setup()
    renderApp('/sv/thuc-tap')
    await user.click(await screen.findByRole('link', { name: 'Xem lịch sử thực tập' }))
    const rows = await screen.findByRole('list', { name: 'Dòng thời gian thực tập' })
    expect(within(rows).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      expect.stringContaining('Nộp đơn ứng tuyển'), expect.stringContaining('Tạo hồ sơ thực tập'),
    ])
  })
  it('shows the result list and a timeline link for each own placement', async () => {
    renderApp('/sv/ket-qua')
    expect(await screen.findByRole('heading', { name: 'Kết quả thực tập', level: 1 })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Thực tập TT-2026-0501' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem lịch sử thực tập' })).toHaveAttribute('href', '/thuc-tap/501/lich-su')
    expect(await screen.findByText('Kết quả hiển thị sau khi thực tập hoàn thành.')).toBeInTheDocument()
  })

})
