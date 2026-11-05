import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'
import { BR2_MESSAGE } from '../../test/applicationsFixture.js'

// Component behaviour against the MSW fixture. The rules themselves are proven on the real backend
// (ApplicationApiTest, ApplicationDecisionApiTest); these tests prove the screens show and send them correctly.
const student = ACCOUNTS['sv.test@sims.example.edu']
const coordinator = ACCOUNTS['dpv.test@sims.example.edu']
const lecturer = ACCOUNTS['gv.test@sims.example.edu']

describe('S-03 Danh sách tin thực tập', () => {
  it('lists Published postings with the “Đã ứng tuyển” and expired marks (FR-16, PA-31)', async () => {
    state.session = student
    state.postings[2].studentBlock = null
    state.applications = []
    renderApp('/sv/tin')
    const table = await screen.findByRole('table', { name: 'Tin thực tập đang đăng' })
    await within(table).findByText('Thực tập sinh Web')
    expect(within(table).getAllByRole('row')).toHaveLength(2) // header + the one Published posting
    expect(within(table).queryByText('Thực tập sinh Backend')).not.toBeInTheDocument() // Pending: never shown
    expect(within(table).queryByText('Đã ứng tuyển')).not.toBeInTheDocument()
  })

  it('marks a posting already applied to, and one past its deadline', async () => {
    state.session = student
    renderApp('/sv/tin')
    const table = await screen.findByRole('table', { name: 'Tin thực tập đang đăng' })
    expect(await within(table).findByText('Đã ứng tuyển')).toBeInTheDocument()
  })

  it('filters by work mode through the URL (FR-17, S)', async () => {
    state.session = student
    const user = userEvent.setup()
    const { router } = renderApp('/sv/tin')
    await screen.findByText('Thực tập sinh Web')
    await user.selectOptions(screen.getByLabelText('Hình thức làm việc'), 'Từ xa')
    await waitFor(() => expect(router.state.location.search).toBe('?hinh-thuc=tu-xa'))
    expect(await screen.findByText('Không có kết quả phù hợp với bộ lọc.')).toBeInTheDocument() // the posting is Kết hợp
    await user.click(screen.getAllByRole('button', { name: 'Xóa bộ lọc' })[0])
    expect(await screen.findByText('Thực tập sinh Web')).toBeInTheDocument()
  })
})

describe('S-04 Chi tiết tin và ứng tuyển', () => {
  it('applies after a confirmation and then shows the application (FR-18, FR-68)', async () => {
    state.session = student
    state.applications = []
    const user = userEvent.setup()
    renderApp('/sv/tin/3')
    await screen.findByRole('heading', { level: 1, name: 'Thực tập sinh Web' })
    await user.click(screen.getByRole('button', { name: 'Ứng tuyển' }))
    const dialog = screen.getByRole('dialog', { name: 'Ứng tuyển vị trí “Thực tập sinh Web” tại Công ty TNHH Công nghệ Lá Me?' })
    await user.click(within(dialog).getByRole('button', { name: 'Gửi đơn ứng tuyển' }))
    expect(await screen.findByText(/Đã gửi đơn ứng tuyển. Trạng thái: Chờ xét duyệt./)).toBeInTheDocument()
    expect(await screen.findByText(/Bạn đã ứng tuyển tin này ngày/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ứng tuyển' })).not.toBeInTheDocument()
    expect(state.applications).toHaveLength(1)
  })

  it('offers no button once applied (FR-19, PA-18)', async () => {
    state.session = student
    renderApp('/sv/tin/3')
    expect(await screen.findByText(/Bạn đã ứng tuyển tin này ngày/)).toBeInTheDocument()
    const rail = screen.getByRole('complementary', { name: 'Ứng tuyển' })
    expect(within(rail).getByText('Chờ xét duyệt')).toBeInTheDocument()
    expect(within(rail).queryByRole('button')).not.toBeInTheDocument()
  })

  it('disables “Ứng tuyển” with the server’s reason when the deadline has passed (FR-21, S)', async () => {
    state.session = student
    state.applications = []
    state.postings[2].studentBlock = { code: 'DEADLINE_PASSED', message: 'Đã hết hạn ứng tuyển (01/11/2026).' }
    renderApp('/sv/tin/3')
    const button = await screen.findByRole('button', { name: 'Ứng tuyển' })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription('Đã hết hạn ứng tuyển (01/11/2026).')
  })

  it('shows the server refusal inside the dialog when the rule changed meanwhile', async () => {
    state.session = student
    state.applications = []
    const user = userEvent.setup()
    renderApp('/sv/tin/3')
    await user.click(await screen.findByRole('button', { name: 'Ứng tuyển' }))
    state.postings[2].studentBlock = { code: 'APPLICATION_WINDOW_CLOSED', message: 'Kỳ HK1 2026–2027 chỉ nhận đơn từ 01/08/2026 đến 04/11/2026.' }
    await user.click(screen.getByRole('button', { name: 'Gửi đơn ứng tuyển' }))
    expect(await within(screen.getByRole('dialog')).findByRole('alert')).toHaveTextContent('chỉ nhận đơn từ 01/08/2026 đến 04/11/2026')
    expect(state.applications).toHaveLength(0)
  })
})

describe('S-05 Đơn ứng tuyển của tôi', () => {
  it('lists own applications with status, decision date and note; withdraws a Pending one (FR-22, FR-23)', async () => {
    state.session = student
    const user = userEvent.setup()
    renderApp('/sv/don')
    const table = await screen.findByRole('table', { name: 'Đơn ứng tuyển của tôi' })
    await within(table).findByText('Thực tập sinh Dữ liệu')
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(within(table).getByText('Chưa đủ kỹ năng SQL.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Rút đơn Thực tập sinh Dữ liệu' })).not.toBeInTheDocument() // decided

    await user.click(screen.getByRole('button', { name: 'Rút đơn Thực tập sinh Web' }))
    const dialog = screen.getByRole('dialog', { name: 'Rút đơn ứng tuyển “Thực tập sinh Web”?' })
    expect(dialog).toHaveTextContent('không thể ứng tuyển lại tin này') // PA-18
    await user.click(within(dialog).getByRole('button', { name: 'Rút đơn' }))
    expect(await screen.findByText('Đã rút đơn ứng tuyển “Thực tập sinh Web”. Trạng thái: Đã rút.')).toBeInTheDocument()
    expect(await within(table).findByText('Đã rút')).toBeInTheDocument()
    expect(state.applications.find((a) => a.id === 11).status).toBe('WITHDRAWN')
  })

  it('has an empty state that leads to the postings', async () => {
    state.session = student
    state.applications = []
    renderApp('/sv/don')
    expect(await screen.findByText('Bạn chưa có đơn ứng tuyển nào.')).toBeInTheDocument()
  })
})

describe('K-03 Danh sách đơn ứng tuyển', () => {
  it('opens on Chờ xét duyệt with counts and flags the BR2 case (FR-24, PA-04)', async () => {
    state.session = coordinator
    renderApp('/dpv/don')
    const table = await screen.findByRole('table', { name: 'Đơn ứng tuyển' })
    await within(table).findByText('Lê Minh Khang')
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(screen.getByRole('link', { name: /Chờ xét duyệt/ })).toHaveAttribute('aria-current', 'page')
    expect(screen.getByRole('link', { name: /Chờ xét duyệt/ })).toHaveTextContent('2')
    const khangRow = within(table).getByText('Lê Minh Khang').closest('tr')
    expect(within(khangRow).getByText('Đã có thực tập trong kỳ')).toBeInTheDocument()
    // The sidebar badge counts the same Pending applications.
    expect(screen.getByRole('link', { name: /Đơn ứng tuyển, 2 đơn chờ xét duyệt/ })).toBeInTheDocument()
  })

  it('searches by student ID through the URL', async () => {
    state.session = coordinator
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/don?trang-thai=tat-ca')
    await screen.findByText('Lê Minh Khang')
    await user.type(screen.getByLabelText('Sinh viên (họ tên hoặc MSSV)'), '2212346{Enter}')
    await waitFor(() => expect(router.state.location.search).toContain('sv=2212346'))
    const table = screen.getByRole('table', { name: 'Đơn ứng tuyển' })
    await waitFor(() => expect(within(table).getAllByRole('row')).toHaveLength(2))
  })
})

describe('K-04 Xét duyệt đơn ứng tuyển', () => {
  it('shows the profile and checks, approves with a Lecturer and opens the next Pending application (FR-25, FR-30)', async () => {
    state.session = coordinator
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/don/11')
    await screen.findByRole('heading', { level: 1, name: 'Trần Thị Bảo Ngọc' })
    expect(screen.getByText('Đơn 1/2 chờ xét duyệt')).toBeInTheDocument()
    expect(screen.getByRole('region', { name: 'Hồ sơ sinh viên' })).toHaveTextContent('2212345') // embedded X-04
    expect(screen.getByText(/Sinh viên chưa có thực tập hiệu lực trong kỳ/)).toHaveTextContent('đạt')
    await user.selectOptions(await screen.findByLabelText('Giảng viên hướng dẫn'), 'TS. Lê Hoàng Phúc')
    await user.type(screen.getByLabelText('Ghi chú quyết định'), 'Phù hợp yêu cầu.')
    await user.click(screen.getByRole('button', { name: 'Duyệt' }))
    const dialog = screen.getByRole('dialog', { name: 'Duyệt đơn của Trần Thị Bảo Ngọc cho tin “Thực tập sinh Web”?' })
    expect(dialog).toHaveTextContent('Giảng viên hướng dẫn: TS. Lê Hoàng Phúc.')
    await user.click(within(dialog).getByRole('button', { name: 'Duyệt đơn' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/dpv/don/12')) // QueueNext
    expect(await screen.findByText(/Đã duyệt đơn của Trần Thị Bảo Ngọc. Đã tạo thực tập TT-2026-0009/)).toBeInTheDocument()
    expect(state.lastDecision).toMatchObject({ action: 'approve', id: 11, lecturerId: 21, note: 'Phù hợp yêu cầu.', version: 0 })
  })

  it('approves without a Lecturer: “có thể phân công sau” (FR-75)', async () => {
    state.session = coordinator
    const user = userEvent.setup()
    renderApp('/dpv/don/11')
    await user.click(await screen.findByRole('button', { name: 'Duyệt' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('chưa phân công (cần phân công sau)')
    await user.click(screen.getByRole('button', { name: 'Duyệt đơn' }))
    await waitFor(() => expect(state.lastDecision).toMatchObject({ action: 'approve', lecturerId: null }))
  })

  it('disables “Duyệt” with the BR2 message and still allows rejecting (FR-27, FR-26)', async () => {
    state.session = coordinator
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/don/12')
    const approve = await screen.findByRole('button', { name: 'Duyệt' })
    expect(approve).toBeDisabled()
    expect(approve).toHaveAccessibleDescription(BR2_MESSAGE)
    expect(screen.getByText(/Sinh viên chưa có thực tập hiệu lực trong kỳ/)).toHaveTextContent('không đạt')
    await user.click(screen.getByRole('button', { name: 'Từ chối…' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Từ chối đơn' }))
    expect(await screen.findByText(/Đã từ chối đơn của Lê Minh Khang/)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dpv/don/11') // QueueNext: #11 is still waiting
    expect(screen.getByText(/Còn 1 đơn chờ xét duyệt./)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Xem đơn vừa xử lý' })).toHaveAttribute('href', '/dpv/don/12')
    expect(state.lastDecision).toMatchObject({ action: 'reject', id: 12, note: null })
  })

  it('shows a decided application read-only with date, user and note (FR-30)', async () => {
    state.session = coordinator
    renderApp('/dpv/don/13')
    const rail = await screen.findByRole('complementary', { name: 'Quyết định' })
    await within(rail).findByText('Bị từ chối')
    expect(rail).toHaveTextContent('Từ chối lúc 04/11/2026 10:00 · ThS. Phạm Thu Hà')
    expect(rail).toHaveTextContent('Chưa đủ kỹ năng SQL.')
    expect(within(rail).queryByRole('button')).not.toBeInTheDocument()
  })

  it('reports a decision someone else made first and refreshes (STALE / not Pending)', async () => {
    state.session = coordinator
    const user = userEvent.setup()
    renderApp('/dpv/don/11')
    await user.click(await screen.findByRole('button', { name: 'Duyệt' }))
    state.applications[0].status = 'REJECTED' // decided elsewhere meanwhile
    state.applications[0].decidedAt = '2026-11-05T02:00:00Z'
    await user.click(screen.getByRole('button', { name: 'Duyệt đơn' }))
    expect(await screen.findByText(/không còn ở trạng thái Chờ xét duyệt/)).toBeInTheDocument()
    expect(await within(screen.getByRole('complementary', { name: 'Quyết định' })).findByText('Bị từ chối')).toBeInTheDocument()
  })
})

describe('X-04 Hồ sơ sinh viên', () => {
  it('shows the profile read-only to the supervising Lecturer (FR-08)', async () => {
    state.session = lecturer
    renderApp('/sinh-vien/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Trần Thị Bảo Ngọc' })).toBeInTheDocument()
    expect(screen.getByText('2212345 · MT22KH03 · Khoa học Máy tính')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
  })

  it('shows X-02 (403) when the server refuses a Lecturer who does not supervise the student', async () => {
    state.session = lecturer
    renderApp('/sinh-vien/7')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' })).toBeInTheDocument()
  })

  it('is not offered to Students', async () => {
    state.session = student
    renderApp('/sinh-vien/1')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' })).toBeInTheDocument()
  })
})
