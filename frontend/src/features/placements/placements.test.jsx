import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, server, state } from '../../test/server.js'

beforeEach(() => { state.session = ACCOUNTS['dpv.test@sims.example.edu'] })

describe('M09 · placements', () => {
  it('K-05 filters Lecturer-needed rows and keeps filters in the URL', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/thuc-tap')
    await screen.findByRole('link', { name: 'Trần Thị Bảo Ngọc' })
    await user.click(screen.getByRole('link', { name: 'Cần phân công giảng viên', exact: true }))
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Lê Minh Khang' })).not.toBeInTheDocument())
    expect(router.state.location.search).toContain('nhom=can-phan-cong')
    await user.type(screen.getByLabelText('Tìm thực tập'), 'không tồn tại')
    await user.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
    expect(await screen.findByText('Không có kết quả phù hợp với bộ lọc.')).toBeInTheDocument()
    await user.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' })[0])
    expect(await screen.findByRole('link', { name: 'Trần Thị Bảo Ngọc' })).toBeInTheDocument()
    expect(router.state.location.search).toBe('?nhom=can-phan-cong')
  })

  it('K-06 expands the assignment form, saves it and refreshes the dossier and audit (FR-75)', async () => {
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501?muc=thao-tac')
    await user.click(await screen.findByRole('button', { name: 'Phân công', exact: true }))
    expect(screen.getByRole('button', { name: 'Phân công', exact: true })).toHaveAttribute('aria-expanded', 'true')
    await user.selectOptions(screen.getByRole('combobox', { name: /Giảng viên hướng dẫn/ }), '21')
    await user.click(screen.getByRole('button', { name: 'Lưu phân công' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã phân công giảng viên hướng dẫn.')
    expect(screen.queryByRole('button', { name: 'Phân công', exact: true })).not.toBeInTheDocument()
    // DEC-17: the audited history is folded under the progress panel, above the tabs.
    expect(await within(screen.getByRole('list', { name: 'Lịch sử thao tác' })).findByText('Phân công giảng viên')).toBeInTheDocument()
    expect(state.placements[0].lecturer.id).toBe(21)
  })

  it('K-06 requires a cancellation reason, then becomes read-only with actor/date/history (FR-32)', async () => {
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501?muc=thao-tac')
    await user.click(await screen.findByRole('button', { name: 'Hủy thực tập…' }))
    const dialog = screen.getByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Hủy thực tập', exact: true }))
    expect(await screen.findByText('Vui lòng nhập lý do.')).toBeInTheDocument()
    expect(state.placements[0].status).toBe('APPROVED')
    await user.type(within(dialog).getByLabelText(/Lý do hủy/), 'Không thể tiếp tục thực tập.')
    await user.click(within(dialog).getByRole('button', { name: 'Hủy thực tập', exact: true }))
    expect(await screen.findByText('Đã hủy thực tập và giải phóng chỗ của tin.')).toBeInTheDocument()
    expect(await screen.findByText('Thực tập đã hoàn thành hoặc đã hủy · chỉ xem.')).toBeInTheDocument()
    expect(screen.getAllByText('Lý do: Không thể tiếp tục thực tập.').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Hủy thực tập…' })).not.toBeInTheDocument()
  })

  it('K-06 shows stale-server refusals inside the cancellation dialog', async () => {
    const user = userEvent.setup()
    renderApp('/dpv/thuc-tap/501?muc=thao-tac')
    await user.click(await screen.findByRole('button', { name: 'Hủy thực tập…' }))
    state.placements[0].version = 9
    const dialog = screen.getByRole('dialog')
    await user.type(within(dialog).getByLabelText(/Lý do hủy/), 'Lý do kiểm tra')
    await user.click(within(dialog).getByRole('button', { name: 'Hủy thực tập', exact: true }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Dữ liệu đã thay đổi.')
    expect(state.placements[0].status).toBe('APPROVED')
  })

  it('L-02 is scoped and its row opens the dossier, whose Tổng quan shows the read-only student profile (DEC-16)', async () => {
    state.session = ACCOUNTS['gv.test@sims.example.edu']
    const user = userEvent.setup()
    renderApp('/gv/sinh-vien')
    expect(await screen.findByRole('link', { name: 'Lê Minh Khang' })).toHaveAttribute('href', '/gv/thuc-tap/502')
    expect(screen.queryByText('Trần Thị Bảo Ngọc')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Hủy thực tập…' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('link', { name: 'Lê Minh Khang' }))
    expect(await screen.findByRole('region', { name: 'Hồ sơ sinh viên' })).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Tiến trình thực tập' })).toBeInTheDocument()
  })

  it('home counts use the same scope and lead to the right placement list', async () => {
    renderApp('/dpv')
    expect(await screen.findByRole('link', { name: 'Cần phân công giảng viên 1 thực tập' })).toHaveAttribute('href', '/dpv/thuc-tap?nhom=can-phan-cong')
  })

  it('S-01 shows the actual placement and Lecturer-needed status', async () => {
    state.session = ACCOUNTS['sv.test@sims.example.edu']
    renderApp('/sv')
    const panel = await screen.findByRole('region', { name: 'Thực tập trong kỳ đang mở' })
    expect(await within(panel).findByText('TT-2026-0501')).toBeInTheDocument()
    expect(within(panel).getByText('Cần phân công giảng viên')).toBeInTheDocument()
  })

  it('list errors can be retried and pagination does not truncate later rows', async () => {
    server.use(http.get('/api/v1/placements', () => HttpResponse.json({}, { status: 500 })))
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/thuc-tap')
    expect(await screen.findByText('Không tải được danh sách thực tập.')).toBeInTheDocument()
    server.resetHandlers()
    state.placements = Array.from({ length: 21 }, (_, i) => ({ ...state.placements[0], id: 600 + i, code: `TT-2026-${600 + i}` }))
    await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    await user.click(await screen.findByRole('button', { name: 'Trang sau' }))
    expect(await screen.findByText(/TT-2026-620/)).toBeInTheDocument()
    expect(router.state.location.search).toContain('trang=2')
  })

  it('the route guard refuses Company access to K-06', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    renderApp('/dpv/thuc-tap/501')
    expect(await screen.findByRole('heading', { name: 'Không có quyền truy cập' })).toBeInTheDocument()
  })
})
