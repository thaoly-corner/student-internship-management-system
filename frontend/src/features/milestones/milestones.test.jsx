import { describe, expect, it } from 'vitest'
import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'
import { nextMilestone } from './milestoneRules.js'

const asStudent = () => { state.session = ACCOUNTS['sv.test@sims.example.edu'] }
const withLecturer = () => { state.placements[0].lecturer = { id: 21, name: 'TS. Lê Hoàng Phúc' }; state.placements[0].lecturerNeeded = false }
const item = (title) => screen.getByRole('heading', { level: 3, name: title }).closest('li')

describe('M12 · rules', () => {
  it('picks the earliest Open milestone', () => {
    expect(nextMilestone([{ id: 1, status: 'COMPLETED' }, { id: 2, status: 'OPEN' }, { id: 3, status: 'OPEN' }]).id).toBe(2)
    expect(nextMilestone([{ id: 1, status: 'COMPLETED' }])).toBeNull()
  })
})

describe('M12 · S-06 Kỳ thực tập của tôi (FR-38, FR-39, FR-76)', () => {
  it('without a Lecturer: shows the BR8 notice and every completion action disabled with its reason', async () => {
    asStudent()
    const user = userEvent.setup()
    renderApp('/sv')
    await user.click(await screen.findByRole('link', { name: 'Kỳ thực tập của tôi' }))
    expect(await screen.findByText('Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ.')).toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Tiến độ' })) // DEC-18: milestones and reports in one tab
    await screen.findByRole('heading', { level: 3, name: 'Nộp kế hoạch thực tập' })
    const buttons = screen.getAllByRole('button', { name: 'Đánh dấu hoàn thành' })
    expect(buttons).toHaveLength(2)
    buttons.forEach((b) => { expect(b).toBeDisabled(); expect(b).toHaveAccessibleDescription('Chưa có giảng viên hướng dẫn: chưa thể đánh dấu hoàn thành.') })
    expect(state.completions).toBe(0)
  })

  it('shows due dates, status and the Quá hạn flag, and the next milestone in the rail', async () => {
    asStudent()
    const tab = renderApp('/sv/bao-cao')
    const first = await screen.findByRole('heading', { level: 3, name: 'Nộp kế hoạch thực tập' })
    const row = first.closest('li')
    expect(within(row).getByText('Quá hạn')).toBeInTheDocument()
    expect(within(row).getByText('10/11/2026')).toBeInTheDocument()
    expect(within(row).getByText('Chưa hoàn thành')).toBeInTheDocument()
    expect(within(item('Báo cáo giữa kỳ')).queryByText('Quá hạn')).not.toBeInTheDocument()
    tab.unmount()
    renderApp('/sv/thuc-tap') // the next milestone stays in the Tổng quan rail
    const rail = await screen.findByRole('complementary', { name: 'Việc cần làm' })
    await within(rail).findByText(/Nộp kế hoạch thực tập · hạn/)
    expect(within(rail).getByText(/Nộp kế hoạch thực tập · hạn/)).toBeInTheDocument()
  })

  it('completes a milestone with evidence text and file; it then shows the evidence and no action', async () => {
    asStudent(); withLecturer()
    const user = userEvent.setup({ applyAccept: false }) // the OS picker's filter can be bypassed; the field still refuses
    renderApp('/sv/bao-cao')
    await screen.findByRole('heading', { level: 3, name: 'Nộp kế hoạch thực tập' })
    expect(screen.queryByText(/Chưa có giảng viên hướng dẫn\. Bạn chưa thể/)).not.toBeInTheDocument()
    await user.click(within(item('Nộp kế hoạch thực tập')).getByRole('button', { name: 'Đánh dấu hoàn thành' }))
    const form = screen.getByRole('form', { name: 'Hoàn thành Nộp kế hoạch thực tập' })
    expect(within(form).getByText('Sau khi lưu, mốc công việc không thể chuyển lại Chưa hoàn thành.')).toBeInTheDocument()
    await user.type(within(form).getByLabelText(/Minh chứng/), 'Đã gửi kế hoạch cho người hướng dẫn')
    const input = document.querySelector('[data-file-input="moc-301-form-tep"]')
    await user.upload(input, new File(['%PDF-1.7'], 'ke-hoach.exe', { type: 'application/octet-stream' }))
    expect(within(form).getByText('Chỉ chấp nhận tệp PDF hoặc DOCX.')).toBeInTheDocument()
    await user.upload(input, new File(['%PDF-1.7'], 'ke-hoach.pdf', { type: 'application/pdf' }))
    await user.click(within(form).getByRole('button', { name: 'Lưu hoàn thành' }))
    expect(await screen.findByText('Đã đánh dấu hoàn thành “Nộp kế hoạch thực tập”.')).toBeInTheDocument()
    const done = item('Nộp kế hoạch thực tập')
    expect(within(done).getByText('Hoàn thành')).toBeInTheDocument()
    expect(within(done).getByText('Đã gửi kế hoạch cho người hướng dẫn')).toBeInTheDocument()
    expect(within(done).getByRole('link', { name: 'Tải xuống minh chứng ke-hoach.pdf' })).toHaveAttribute('href', '/api/v1/files/9300')
    expect(within(done).queryByRole('button')).not.toBeInTheDocument()
    expect(state.completions).toBe(1)
  })

  it('shows the server refusal inside the form and refreshes when the milestone changed meanwhile', async () => {
    asStudent(); withLecturer()
    const user = userEvent.setup()
    renderApp('/sv/bao-cao')
    await screen.findByRole('heading', { level: 3, name: 'Báo cáo giữa kỳ' })
    await user.click(within(item('Báo cáo giữa kỳ')).getByRole('button', { name: 'Đánh dấu hoàn thành' }))
    state.milestones[1].status = 'COMPLETED'
    await user.click(screen.getByRole('button', { name: 'Lưu hoàn thành' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Mốc công việc đã hoàn thành nên không thể thay đổi. Vui lòng tải lại.')
  })

  it('shows the empty state when there is no placement', async () => {
    asStudent(); state.placements = []
    renderApp('/sv/bao-cao')
    expect(await screen.findByText('Bạn chưa có thực tập được duyệt trong kỳ đang mở.')).toBeInTheDocument()
  })

  it('cancelled placement is read-only: reason shown, no completion action', async () => {
    asStudent()
    state.placements[0].status = 'CANCELLED'
    state.placements[0].cancellation = { at: '2026-11-12T03:00:00Z', by: 'ThS. Phạm Thu Hà', reason: 'Sinh viên chuyển kỳ.' }
    const overview = renderApp('/sv/thuc-tap')
    expect(await screen.findByText(/Lý do: Sinh viên chuyển kỳ\./)).toBeInTheDocument()
    overview.unmount()
    renderApp('/sv/bao-cao') // DEC-18: the milestones are in the Tiến độ tab
    await screen.findByRole('heading', { level: 3, name: 'Nộp kế hoạch thực tập' })
    expect(screen.queryByRole('button', { name: 'Đánh dấu hoàn thành' })).not.toBeInTheDocument()
  })

  it('S-01 shows the next milestone flagged overdue', async () => {
    asStudent()
    renderApp('/sv')
    const panel = (await screen.findByRole('heading', { name: 'Mốc công việc tiếp theo' })).closest('section')
    expect(await within(panel).findByText(/Nộp kế hoạch thực tập · hạn/)).toBeInTheDocument()
    expect(within(panel).getByText('Quá hạn')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Xem kỳ thực tập của tôi' })).toHaveAttribute('href', '/sv/thuc-tap')
  })
})

describe('M12 · L-03 Quản lý mốc công việc (FR-37)', () => {
  it('opens from L-02, adds, edits and removes Open milestones; completed ones stay read-only', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    const user = userEvent.setup()
    renderApp('/gv/sinh-vien')
    // DEC-16/18: the row opens the Lecturer's dossier; L-03 is the first part of its "Tiến độ" tab.
    await user.click(await screen.findByRole('link', { name: 'Lê Minh Khang' }))
    await user.click(await screen.findByRole('link', { name: 'Tiến độ' }))
    expect(await screen.findByRole('heading', { level: 1, name: 'Lê Minh Khang' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 2, name: 'Mốc công việc' })).toBeInTheDocument()
    const completed = (await screen.findAllByRole('heading', { level: 3, name: 'Nộp kế hoạch thực tập' }))[0].closest('li')
    expect(within(completed).queryByRole('button')).not.toBeInTheDocument()
    expect(within(completed).getByText('Đã gửi kế hoạch qua email.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Thêm mốc công việc' }))
    const form = screen.getByRole('form', { name: 'Thêm mốc công việc' })
    await user.click(within(form).getByRole('button', { name: 'Thêm mốc công việc' }))
    expect(within(form).getByText('Vui lòng nhập tiêu đề mốc công việc.')).toBeInTheDocument()
    expect(within(form).getByText('Vui lòng nhập hạn hoàn thành.')).toBeInTheDocument()
    await user.type(within(form).getByLabelText(/Tiêu đề/), 'Trình bày kiến trúc')
    await user.type(within(form).getByLabelText(/^Hạn/), '20/12/2026')
    await user.tab()
    await user.click(within(form).getByRole('button', { name: 'Thêm mốc công việc' }))
    expect(await screen.findByText('Đã cập nhật mốc công việc.')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { level: 3, name: 'Trình bày kiến trúc' })).toBeInTheDocument()

    await user.click(within(item('Demo sản phẩm')).getByRole('button', { name: 'Sửa Demo sản phẩm' }))
    const edit = screen.getByRole('form', { name: 'Lưu mốc công việc' })
    await user.clear(within(edit).getByLabelText(/Tiêu đề/))
    await user.type(within(edit).getByLabelText(/Tiêu đề/), 'Demo sản phẩm lần 1')
    await user.click(within(edit).getByRole('button', { name: 'Lưu mốc công việc' }))
    expect(await screen.findByRole('heading', { level: 3, name: 'Demo sản phẩm lần 1' })).toBeInTheDocument()

    await user.click(within(item('Demo sản phẩm lần 1')).getByRole('button', { name: 'Xóa Demo sản phẩm lần 1' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Xóa mốc công việc “Demo sản phẩm lần 1”?')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Xóa mốc công việc' }))
    expect(await screen.findByText('Đã xóa mốc công việc “Demo sản phẩm lần 1”.')).toBeInTheDocument()
    expect(state.milestones.some((m) => m.title === 'Demo sản phẩm lần 1')).toBe(false)
  })
})

describe('M12 · K-07 Mẫu mốc công việc (FR-36, PA-33)', () => {
  it('states the PA-33 rule, adds, edits with validation and deletes with confirmation', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    const user = userEvent.setup()
    renderApp('/dpv')
    await user.click(await screen.findByRole('link', { name: 'Mẫu mốc công việc' }))
    expect(await screen.findByText('Thay đổi áp dụng cho thực tập được duyệt sau thời điểm lưu; không thay đổi mốc của thực tập đã có.')).toBeInTheDocument()
    await screen.findByText('Kế hoạch tuần đầu')

    await user.click(screen.getByRole('button', { name: 'Thêm mốc' }))
    const form = screen.getByRole('form', { name: 'Thêm mốc vào mẫu' })
    await user.type(within(form).getByLabelText(/Tiêu đề/), 'Bảo vệ cuối kỳ')
    await user.type(within(form).getByLabelText(/Hạn \(số ngày/), '-3')
    await user.click(within(form).getByRole('button', { name: 'Thêm vào mẫu' }))
    expect(within(form).getByText('Số ngày phải từ 0 đến 3.650.')).toBeInTheDocument()
    await user.clear(within(form).getByLabelText(/Hạn \(số ngày/))
    await user.type(within(form).getByLabelText(/Hạn \(số ngày/), '80')
    await user.click(within(form).getByRole('button', { name: 'Thêm vào mẫu' }))
    expect(await screen.findByText('Đã thêm mốc “Bảo vệ cuối kỳ” vào mẫu.')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Bảo vệ cuối kỳ/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Sửa Báo cáo giữa kỳ' }))
    const edit = screen.getByRole('form', { name: 'Sửa Báo cáo giữa kỳ' })
    await user.clear(within(edit).getByLabelText(/Hạn \(số ngày/))
    await user.type(within(edit).getByLabelText(/Hạn \(số ngày/), '50')
    await user.click(within(edit).getByRole('button', { name: 'Lưu mốc' }))
    expect(await screen.findByText('Đã lưu mốc “Báo cáo giữa kỳ”.')).toBeInTheDocument()
    expect(state.template.find((t) => t.id === 2).dueOffsetDays).toBe(50)

    await user.click(screen.getByRole('button', { name: 'Xóa Nộp kế hoạch thực tập' }))
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Thực tập được duyệt sau đó sẽ không có mốc này. Mốc đã sao chép vào các thực tập hiện có được giữ nguyên.')).toBeInTheDocument()
    await user.click(within(dialog).getByRole('button', { name: 'Xóa khỏi mẫu' }))
    expect(await screen.findByText('Đã xóa mốc “Nộp kế hoạch thực tập” khỏi mẫu.')).toBeInTheDocument()
  })
})
