import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'

const withLecturer = () => { state.placements[0].lecturer = { id: 21, name: 'TS. Lê Hoàng Phúc' }; state.placements[0].lecturerNeeded = false }

describe('M14 · FR-77 cancellation requests (PA-27)', () => {
  it('S-06: the Student sends a request with a required reason, then sees it pending and cannot send another', async () => {
    state.session = ACCOUNTS['sv.test@sims.example.edu']
    const user = userEvent.setup()
    renderApp('/sv/thuc-tap')
    await user.click(await screen.findByRole('button', { name: 'Gửi yêu cầu hủy' }))
    await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }))
    expect(screen.getByText('Vui lòng nhập lý do.')).toBeInTheDocument()
    await user.type(screen.getByLabelText(/^Lý do/), 'Gia đình chuyển nơi ở.')
    await user.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }))
    expect(await screen.findByText(/Đang chờ điều phối viên xử lý\./)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Gửi yêu cầu hủy' })).not.toBeInTheDocument()
    expect(state.placements[0].status).toBe('APPROVED')
  })

  const openRequest = (id, reason) => ({ id, placementId: 501, reason, status: 'OPEN', createdAt: '2026-11-12T03:00:00Z',
    decidedAt: null, decidedBy: null, decisionNote: null, version: 0 })

  it('K-01 counts open requests and links to the K-05 tab', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.cancellations = [openRequest(950, 'Nhận học bổng trao đổi.')]
    renderApp('/dpv')
    const cell = await screen.findByRole('link', { name: /Yêu cầu hủy đang mở/ })
    expect(cell).toHaveAttribute('href', '/dpv/thuc-tap?nhom=yeu-cau-huy')
    await waitFor(() => expect(cell).toHaveTextContent('1'))
  })

  it('K-06 declines with a required note; the placement keeps its status', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.cancellations = [openRequest(950, 'Nhận học bổng trao đổi.')]
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501?muc=thao-tac')
    expect(await screen.findByText('Lý do: Nhận học bổng trao đổi.')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Từ chối yêu cầu' }))
    const dialog = screen.getAllByRole('dialog').find((d) => d.open)
    await user.click(within(dialog).getByRole('button', { name: 'Từ chối yêu cầu' }))
    expect(within(dialog).getByText('Vui lòng nhập lý do.')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/Ghi chú từ chối/), 'Còn 3 tuần, nên hoàn thành.')
    await user.click(within(dialog).getByRole('button', { name: 'Từ chối yêu cầu' }))
    expect(await screen.findByText('Đã từ chối yêu cầu hủy. Sinh viên sẽ thấy ghi chú của bạn.')).toBeInTheDocument()
    expect(state.cancellations[0].status).toBe('DECLINED')
    expect(state.placements[0].status).toBe('APPROVED')
  })

  it('K-06 accepts a request, which cancels the placement with the request reason', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    state.cancellations = [openRequest(951, 'Lý do mới.')]
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501?muc=thao-tac')
    await user.click(await screen.findByRole('button', { name: 'Hủy thực tập theo yêu cầu' }))
    const dialog = screen.getAllByRole('dialog').find((d) => d.open)
    await user.click(within(dialog).getByRole('button', { name: 'Hủy thực tập' }))
    expect(await screen.findByText('Đã hủy thực tập theo yêu cầu của sinh viên.')).toBeInTheDocument()
    expect(state.placements[0].status).toBe('CANCELLED')
    expect(state.placements[0].cancellation.reason).toBe('Lý do mới.')
  })
})

describe('M14 · FR-33 change the Lecturer', () => {
  it('K-06 offers "Đổi" once assigned, excludes the current Lecturer and saves', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    withLecturer()
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501?muc=thao-tac')
    await user.click(await screen.findByRole('button', { name: 'Đổi', exact: true }))
    expect(screen.getByText('Giảng viên trước sẽ không còn truy cập thực tập này; nhận xét đã viết vẫn giữ tên người viết.')).toBeInTheDocument()
    const select = await screen.findByLabelText(/Giảng viên mới/)
    await waitFor(() => expect(within(select).queryByRole('option', { name: 'TS. Nguyễn Thị Mai' })).toBeInTheDocument())
    expect(within(select).queryByRole('option', { name: 'TS. Lê Hoàng Phúc' })).not.toBeInTheDocument()
    await user.selectOptions(select, '22')
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText('Đã đổi giảng viên hướng dẫn. Giảng viên trước không còn truy cập thực tập này.')).toBeInTheDocument()
    expect(state.placements[0].lecturer.id).toBe(22)
  })
})

describe('M14 · FR-74 L-02 filters and sort', () => {
  it('keeps class, status, overdue and sort in the URL and flags overdue rows', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    state.placements[1].overdueMilestones = true
    const user = userEvent.setup()
    const { router } = renderApp('/gv/sinh-vien')
    const row = (await screen.findByRole('link', { name: 'Lê Minh Khang' })).closest('tr')
    expect(within(row).getByText('Quá hạn')).toBeInTheDocument()
    await waitFor(() => expect(within(screen.getByLabelText('Lớp')).getByRole('option', { name: 'MT22KH03' })).toBeInTheDocument())
    await user.selectOptions(screen.getByLabelText('Lớp'), 'MT22KH03')
    await user.selectOptions(screen.getByLabelText('Mốc công việc'), '1')
    await user.selectOptions(screen.getByLabelText('Sắp xếp'), 'lop')
    await user.selectOptions(screen.getByLabelText('Trạng thái'), 'APPROVED')
    const search = new URLSearchParams(router.state.location.search)
    expect(Object.fromEntries(search)).toMatchObject({ lop: 'MT22KH03', 'qua-han': '1', sx: 'lop', tt: 'APPROVED' })
  })
})
