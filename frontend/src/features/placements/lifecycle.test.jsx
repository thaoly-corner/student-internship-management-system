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
    // DEC-16: the result lives only in the Kết quả tab, not on Tổng quan.
    const first = renderApp('/sv/ket-qua')
    expect(await screen.findByText('Kết quả hiển thị sau khi thực tập hoàn thành.')).toBeInTheDocument()
    expect(screen.queryByText(/Kết quả tổng hợp/)).not.toBeInTheDocument()
    first.unmount()
    state.placements[0].status = 'COMPLETED'
    server.use(http.get('/api/v1/placements/501/result', () => HttpResponse.json({ companyMean: 7, lecturerMean: 7.5, overall: 7.3 })),
      http.get('/api/v1/placements/501/result/evaluations', () => HttpResponse.json([])))
    const overview = renderApp('/sv/thuc-tap')
    expect(await screen.findByRole('link', { name: 'Xem kết quả thực tập' })).toHaveAttribute('href', '/sv/ket-qua')
    expect(screen.queryByRole('region', { name: 'Tổng hợp kết quả' })).not.toBeInTheDocument()
    overview.unmount()
    renderApp('/sv/ket-qua')
    expect(await screen.findByRole('row', { name: 'Kết quả tổng hợp 7,3' })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: 'Điểm doanh nghiệp (trung bình) 7,0' })).toBeInTheDocument()
  })
  it('opens the timeline and displays events in the order returned by the API', async () => {
    server.use(http.get('/api/v1/placements/501/trace', () => HttpResponse.json([
      { id: 'a', action: 'APPLICATION_SUBMITTED', at: '2026-11-01T00:00:00Z', actor: 'Sinh viên' },
      { id: 'b', action: 'PLACEMENT_CREATED', at: '2026-11-02T00:00:00Z', actor: 'Điều phối viên' },
    ])))
    const user = userEvent.setup()
    renderApp('/sv/thuc-tap') // DEC-17: the log is at the end of Tổng quan
    // The log is folded by default; the summary shows how many events it holds, and a click opens it.
    const summary = (await screen.findByText('2 sự kiện')).closest('summary')
    expect(summary.closest('details')).not.toHaveAttribute('open')
    expect(summary).toHaveTextContent('Nhật ký thực tập')
    await user.click(summary)
    expect(summary.closest('details')).toHaveAttribute('open')
    const rows = await screen.findByRole('list', { name: 'Dòng thời gian thực tập' })
    expect(within(rows).getAllByRole('listitem').map((row) => row.textContent)).toEqual([
      expect.stringContaining('Nộp đơn ứng tuyển'), expect.stringContaining('Tạo hồ sơ thực tập'),
    ])
  })
  it('offers no trace link for a placement of a closed term, whose X-03 page cannot open (FR-80)', async () => {
    state.placements[0].term = { ...state.placements[0].term, status: 'CLOSED' }
    renderApp('/sv/ket-qua')
    expect(await screen.findByRole('heading', { name: 'Thực tập TT-2026-0501' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Xem truy vết' })).not.toBeInTheDocument()
  })
  it('shows the result list and a timeline link for each own placement', async () => {
    renderApp('/sv/ket-qua')
    expect(await screen.findByRole('heading', { name: 'Kỳ thực tập của tôi', level: 1 })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Kết quả thực tập', level: 2 })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Thực tập TT-2026-0501' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem truy vết' })).toHaveAttribute('href', '/thuc-tap/501/truy-vet')
    expect(await screen.findByText('Kết quả hiển thị sau khi thực tập hoàn thành.')).toBeInTheDocument()
  })
})

describe('X-03 Tiến trình thực tập on Tổng quan (FR-64, FR-62; DEC-17)', () => {
  const steps = async () => within(await screen.findByRole('list', { name: 'Các bước thực tập' })).getAllByRole('listitem')
  const titles = (items) => items.map((item) => item.querySelector('strong').firstChild.textContent)

  it('shows one chain with the four conditions as marked steps, each with its date and actor', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.placements[1].status = 'IN_PROGRESS'
    Object.assign(state.placements[1].completion, { finalReport: true, companyEvaluation: true })
    renderApp('/thuc-tap/502/truy-vet') // the shared address opens K-06
    expect(await screen.findByRole('heading', { level: 1, name: 'Quản lý thực tập' })).toBeInTheDocument()
    const panel = screen.getByRole('region', { name: 'Tiến trình thực tập' })
    expect(await within(panel).findByText('2/4 điều kiện hoàn tất')).toBeInTheDocument()
    const items = await steps()
    expect(titles(items)).toEqual(['Đơn ứng tuyển', 'Thực tập được duyệt', 'Tiến độ', 'Kết thúc thời gian thực tập',
      'Báo cáo cuối kỳ', 'Đánh giá của doanh nghiệp', 'Đánh giá của giảng viên', 'Hoàn thành'])
    expect(items.filter((item) => item.textContent.includes('điều kiện hoàn tất'))).toHaveLength(4)
    expect(items[1]).toHaveTextContent('ThS. Phạm Thu Hà')
    expect(items[2]).toHaveTextContent('3 báo cáo tiến độ · 2 nhận xét · 1/5 mốc công việc hoàn thành')
    expect(items[3]).toHaveTextContent('Thời gian thực tập chưa kết thúc')
    expect(items[4]).toHaveTextContent('Đã có báo cáo cuối kỳ')
    expect(items[4]).toHaveTextContent('Phiên bản 2')
    expect(within(items[4]).getByRole('link', { name: 'Tải xuống báo cáo cuối kỳ' })).toHaveAttribute('href', '/api/v1/files/9100')
    expect(items[5]).toHaveTextContent('Doanh nghiệp đã nộp đánh giá')
    expect(items[6]).toHaveTextContent('Giảng viên chưa nộp đánh giá')
    expect(items[7]).toHaveTextContent('Chưa đến bước này')
    // Nothing is shown twice: there is no separate trace tab or second steps list.
    expect(screen.queryByRole('link', { name: 'Truy vết' })).not.toBeInTheDocument()
    expect(screen.getAllByRole('list', { name: 'Các bước thực tập' })).toHaveLength(1)
  })

  it('gives the Student no download and the Company only the summary steps', async () => {
    state.placements[0].completion.finalReport = true
    const first = renderApp('/sv/thuc-tap')
    const own = await steps()
    const report = own.find((item) => item.querySelector('strong').firstChild.textContent === 'Báo cáo cuối kỳ')
    expect(report).toHaveTextContent('Phiên bản 2')
    expect(within(report).queryByRole('link')).not.toBeInTheDocument() // PA-11: downloads are for staff
    first.unmount()
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    renderApp('/dn/thuc-tap/501')
    const limited = await steps()
    expect(titles(limited)).toEqual(['Thực tập được duyệt', 'Kết thúc thời gian thực tập', 'Báo cáo cuối kỳ',
      'Đánh giá của doanh nghiệp', 'Đánh giá của giảng viên', 'Hoàn thành'])
    expect(limited.find((item) => item.querySelector('strong').firstChild.textContent === 'Báo cáo cuối kỳ')).not.toHaveTextContent('Phiên bản')
  })

  it("FR-04: another student's placement shows X-02, not an empty trace", async () => {
    renderApp('/thuc-tap/502/truy-vet')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeInTheDocument()
    expect(screen.queryByRole('list', { name: 'Các bước thực tập' })).not.toBeInTheDocument()
  })

  it('the Student finds the chain on Tổng quan; the former Truy vết tab address leads there', async () => {
    renderApp('/sv/truy-vet')
    expect(await screen.findByRole('list', { name: 'Các bước thực tập' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page')
    expect(screen.queryByRole('link', { name: 'Truy vết' })).not.toBeInTheDocument()
    expect(within(screen.getByRole('navigation', { name: 'Điều hướng chính' })).getByRole('link', { name: 'Kỳ thực tập của tôi' })).toHaveAttribute('aria-current', 'page')
  })

  it('shows the cancellation step with its reason, and the old address redirects', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.placements[1].status = 'CANCELLED'
    state.placements[1].cancellation = { at: '2026-11-06T00:00:00Z', by: 'ThS. Phạm Thu Hà', reason: 'Sinh viên chuyển kỳ' }
    renderApp('/thuc-tap/502/lich-su')
    expect(await screen.findByRole('heading', { level: 1, name: 'Quản lý thực tập' })).toBeInTheDocument()
    const items = await steps()
    expect(items.at(-1)).toHaveTextContent('Đã hủy')
    expect(items.at(-1)).toHaveTextContent('Lý do: Sinh viên chuyển kỳ')
    expect(screen.getByText('Không áp dụng: thực tập đã bị hủy.')).toBeInTheDocument()
  })
})
