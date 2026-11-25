import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'

const KHANG = { id: 11, email: 'sv.khang@sims.example.edu', fullName: 'Lê Minh Khang', role: 'STUDENT' }
const nav = (name) => within(screen.getByRole('navigation', { name: 'Điều hướng chính' })).getByRole('link', { name })

describe('M13 · S-07 Báo cáo tiến độ (FR-40, FR-41, FR-76)', () => {
  it('without a Lecturer: BR8 notice and no way to write a report', async () => {
    state.session = ACCOUNTS['sv.test@sims.example.edu']
    renderApp('/sv/bao-cao')
    expect(await screen.findByText('Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ.')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Viết báo cáo tuần này' })).not.toBeInTheDocument()
    expect(await screen.findByText('Chưa có báo cáo tiến độ nào.')).toBeInTheDocument()
  })

  it('lists weeks with comment counts and Sửa only inside the edit window', async () => {
    state.session = KHANG
    const user = userEvent.setup()
    renderApp('/sv')
    await user.click(await screen.findByRole('link', { name: 'Kỳ thực tập của tôi' }).then(() => nav('Kỳ thực tập của tôi')))
    await user.click(await screen.findByRole('link', { name: 'Tiến độ' }))
    const week1 = (await screen.findByRole('link', { name: 'Tuần 1 · 02/11 – 08/11/2026' })).closest('tr')
    expect(within(week1).getByText('1 nhận xét')).toBeInTheDocument()
    expect(within(week1).getByRole('link', { name: 'Xem báo cáo tuần 1' })).toBeInTheDocument()
    const week2 = screen.getByRole('link', { name: 'Tuần 2 · 09/11 – 15/11/2026' }).closest('tr')
    expect(within(week2).getByText('Chưa có')).toBeInTheDocument()
    expect(within(week2).getByRole('link', { name: 'Sửa báo cáo tuần 2' })).toHaveAttribute('href', '/sv/bao-cao/602/sua')
  })

  it('validates all four fields, submits, and opens X-05 with a confirmation', async () => {
    state.session = KHANG
    state.progress = state.progress.filter((u) => u.id !== 602)
    const user = userEvent.setup()
    renderApp('/sv/bao-cao')
    await user.click(await screen.findByRole('link', { name: 'Viết báo cáo tuần này' }))
    const week = await screen.findByLabelText(/Tuần báo cáo/)
    expect(within(week).getByRole('option', { name: 'Tuần 1 · 02/11 – 08/11/2026 · đã có báo cáo — sửa' })).toBeInTheDocument()
    expect(week).toHaveValue('2026-11-09')
    await user.click(screen.getByRole('button', { name: 'Gửi báo cáo' }))
    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('Chưa gửi được. Vui lòng sửa 3 lỗi:')
    expect(summary).toHaveFocus()
    await user.type(screen.getByLabelText(/Công việc đã làm/), 'Viết API đăng nhập')
    await user.type(screen.getByLabelText(/Vướng mắc/), 'Không có')
    await user.type(screen.getByLabelText(/Kế hoạch tiếp theo/), 'Viết test')
    await user.click(screen.getByRole('button', { name: 'Gửi báo cáo' }))
    expect(await screen.findByText('Đã gửi báo cáo tiến độ.')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1, name: 'Báo cáo tuần 2 · 09/11 – 15/11/2026' })).toBeInTheDocument()
    expect(screen.getByText('Viết API đăng nhập')).toBeInTheDocument()
    expect(screen.getByText('Chưa có nhận xét.')).toBeInTheDocument()
    expect(screen.queryByLabelText(/Nhận xét của giảng viên/)).not.toBeInTheDocument()
  })

  it('refuses a week that already has a report before sending', async () => {
    state.session = KHANG
    const user = userEvent.setup()
    renderApp('/sv/bao-cao/moi')
    const week = await screen.findByLabelText(/Tuần báo cáo/)
    expect(screen.getByText(/Không còn tuần nào cần báo cáo/)).toBeInTheDocument()
    await user.selectOptions(week, '2026-11-09')
    expect(screen.getByRole('link', { name: 'Sửa báo cáo đã gửi' })).toHaveAttribute('href', '/sv/bao-cao/602/sua')
  })

  it('edits a report inside its week', async () => {
    state.session = KHANG
    const user = userEvent.setup()
    renderApp('/sv/bao-cao/602/sua')
    const work = await screen.findByLabelText(/Công việc đã làm/)
    expect(work).toHaveValue('Viết API đăng nhập.')
    expect(screen.getByRole('link', { name: 'Tải xuống tuan-2.pdf' })).toBeInTheDocument()
    await user.clear(work)
    await user.type(work, 'Viết API đăng nhập và đăng xuất')
    await user.click(screen.getByRole('button', { name: 'Lưu báo cáo' }))
    expect(await screen.findByText('Đã lưu báo cáo tiến độ.')).toBeInTheDocument()
    expect(screen.getByText('Viết API đăng nhập và đăng xuất')).toBeInTheDocument()
  })
})

describe('M13 · X-05, L-01, L-02, K-06 (FR-42, FR-43, FR-46)', () => {
  it('the assigned Lecturer finds the report from L-01, sees documents, and comments', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    state.documents[0].placementId = 502
    const user = userEvent.setup()
    renderApp('/gv')
    const panel = (await screen.findByRole('heading', { name: /Báo cáo chờ nhận xét/ })).closest('section')
    await user.click(await within(panel).findByRole('link', { name: 'Lê Minh Khang · Tuần 2' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Báo cáo tuần 2 · 09/11 – 15/11/2026' })).toBeInTheDocument()
    const rail = screen.getByRole('complementary', { name: 'Thông tin liên quan' })
    expect(await within(rail).findByRole('link', { name: 'Tải xuống Hợp đồng thực tập' })).toHaveAttribute('href', '/api/v1/files/9001')
    expect(within(rail).getByRole('link', { name: '← Tuần 1' })).toBeInTheDocument()
    expect(screen.getByText('Chưa có nhận xét.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Gửi nhận xét' }))
    expect(screen.getByText('Vui lòng nhập nhận xét.')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/Nhận xét của giảng viên/), 'Cần bổ sung kiểm thử.')
    await user.click(screen.getByRole('button', { name: 'Gửi nhận xét' }))
    expect(await screen.findByText('Đã thêm nhận xét.')).toBeInTheDocument()
    const thread = screen.getByRole('list', { name: 'Danh sách nhận xét' })
    expect(within(thread).getByText('Cần bổ sung kiểm thử.')).toBeInTheDocument()
    expect(within(thread).getByText('TS. Lê Hoàng Phúc')).toBeInTheDocument()
    expect(screen.getByLabelText(/Nhận xét của giảng viên/)).toHaveValue('')
  })

  it('L-02 shows the awaiting count and opens the dossier with one Tiến độ tab (DEC-16, DEC-18)', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    const user = userEvent.setup()
    renderApp('/gv/sinh-vien')
    expect(await screen.findByRole('link', { name: '1 báo cáo chờ nhận xét của Lê Minh Khang' })).toHaveAttribute('href', '/thuc-tap/502/bao-cao/2')
    await user.click(screen.getByRole('link', { name: 'Lê Minh Khang' }))
    const tabs = await screen.findByRole('navigation', { name: 'Nội dung hồ sơ thực tập' })
    expect(within(tabs).getAllByRole('link').map((link) => link.textContent)).toEqual(['Tổng quan', 'Tiến độ', 'Đánh giá'])
    expect(within(tabs).getByRole('link', { name: 'Tiến độ' })).toHaveAttribute('href', '/gv/thuc-tap/502/bao-cao')
    expect(within(tabs).getByRole('link', { name: 'Tổng quan' })).toHaveAttribute('aria-current', 'page')
    await user.click(within(tabs).getByRole('link', { name: 'Tiến độ' }))
    // Milestones (the plan) above the weekly reports (the journal).
    const headings = (await screen.findAllByRole('heading', { level: 2 })).map((h) => h.textContent)
    expect(headings.indexOf('Mốc công việc')).toBeGreaterThan(-1)
    expect(headings.indexOf('Mốc công việc')).toBeLessThan(headings.indexOf('Báo cáo tiến độ'))
  })

  it('K-06 tabs show progress, milestones and documents read-only to the Coordinator', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.documents[0].placementId = 502
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/502')
    await user.click(await screen.findByRole('link', { name: 'Tiến độ' }))
    // DEC-18: one Tiến độ tab holds the milestones and the weekly reports.
    expect(await screen.findByRole('link', { name: 'Tuần 2 · 09/11 – 15/11/2026' })).toHaveAttribute('href', '/thuc-tap/502/bao-cao/2')
    expect(await screen.findByRole('heading', { level: 3, name: 'Demo sản phẩm' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Mốc công việc' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Sửa|Xóa|Đánh dấu/ })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Tài liệu và báo cáo' }))
    expect(await screen.findByRole('link', { name: 'Tải xuống Hợp đồng thực tập' })).toBeInTheDocument()
  })
})
