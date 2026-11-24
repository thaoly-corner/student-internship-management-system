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
    await user.click(await screen.findByRole('link', { name: 'Xem truy vết' }))
    const rows = await screen.findByRole('list', { name: 'Dòng thời gian thực tập' })
    expect(within(rows).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      expect.stringContaining('Nộp đơn ứng tuyển'), expect.stringContaining('Tạo hồ sơ thực tập'),
    ])
  })
  it('shows the result list and a timeline link for each own placement', async () => {
    renderApp('/sv/ket-qua')
    expect(await screen.findByRole('heading', { name: 'Kết quả thực tập', level: 1 })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Thực tập TT-2026-0501' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem truy vết' })).toHaveAttribute('href', '/thuc-tap/501/truy-vet')
    expect(await screen.findByText('Kết quả hiển thị sau khi thực tập hoàn thành.')).toBeInTheDocument()
  })
})

describe('X-03 LifecycleTrace (FR-64)', () => {
  const steps = async () => within(await screen.findByRole('list', { name: 'Các bước thực tập' })).getAllByRole('listitem')

  it('shows the eight steps in order; unreached steps are muted', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.placements[1].status = 'IN_PROGRESS'
    Object.assign(state.placements[1].completion, { finalReport: true, companyEvaluation: true })
    renderApp('/thuc-tap/502/truy-vet')
    expect(await screen.findByRole('heading', { level: 1, name: 'Truy vết quá trình thực tập' })).toBeInTheDocument()
    const items = await steps()
    expect(items.map((item) => item.querySelector('strong').textContent)).toEqual(['Sinh viên', 'Đơn ứng tuyển', 'Thực tập đã duyệt',
      'Tiến độ', 'Báo cáo cuối kỳ', 'Đánh giá của doanh nghiệp', 'Đánh giá của giảng viên', 'Hoàn thành'])
    expect(items[3]).toHaveTextContent('3 báo cáo tiến độ · 2 nhận xét · 1/5 mốc công việc hoàn thành')
    expect(items[4]).toHaveTextContent('Phiên bản 2')
    expect(within(items[4]).getByRole('link', { name: 'Tải xuống báo cáo cuối kỳ' })).toHaveAttribute('href', '/api/v1/files/9100')
    expect(items[5]).toHaveTextContent('Đã nộp')
    expect(items[6]).toHaveTextContent('Chưa đến bước này')
    expect(items[7]).toHaveTextContent('Chưa đến bước này')
  })

  it('gives the Student no download and the Company only the summary steps', async () => {
    state.placements[0].completion.finalReport = true
    const first = renderApp('/thuc-tap/501/truy-vet')
    const own = await steps()
    expect(own[4]).toHaveTextContent('Phiên bản 2')
    expect(within(own[4]).queryByRole('link')).not.toBeInTheDocument() // PA-11: downloads are for staff
    first.unmount()
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    renderApp('/thuc-tap/501/truy-vet')
    const limited = await steps()
    expect(limited.map((item) => item.querySelector('strong').textContent)).toEqual(['Thực tập đã duyệt', 'Đánh giá của doanh nghiệp', 'Hoàn thành'])
  })

  it("FR-04: another student's placement shows X-02, not an empty trace", async () => {
    renderApp('/thuc-tap/502/truy-vet')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Các bước thực tập' })).not.toBeInTheDocument()
  })

  it('the Student sidebar item opens the trace of the own placement', async () => {
    const user = userEvent.setup()
    renderApp('/sv')
    await user.click(await screen.findByRole('link', { name: 'Truy vết quá trình' }))
    expect(await screen.findByRole('list', { name: 'Các bước thực tập' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Truy vết quá trình thực tập' })).toBeInTheDocument()
  })

  it('shows the cancellation step with its reason, and the old address redirects', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.placements[1].status = 'CANCELLED'
    state.placements[1].cancellation = { at: '2026-11-06T00:00:00Z', by: 'ThS. Phạm Thu Hà', reason: 'Sinh viên chuyển kỳ' }
    renderApp('/thuc-tap/502/lich-su')
    expect(await screen.findByRole('heading', { level: 1, name: 'Truy vết quá trình thực tập' })).toBeInTheDocument()
    const items = await steps()
    expect(items.at(-1)).toHaveTextContent('Đã hủy')
    expect(items.at(-1)).toHaveTextContent('Lý do: Sinh viên chuyển kỳ')
  })
})
