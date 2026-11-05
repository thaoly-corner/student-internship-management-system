import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'
import { toBody, toValues, validate } from './postingForm.js'

const company = ACCOUNTS['dn.test@sims.example.edu']
const coordinator = ACCOUNTS['dpv.test@sims.example.edu']

describe('C-02 Tin thực tập của tôi', () => {
  it('lists the company’s postings with status tabs, rejection reasons and edit only where allowed (FR-11, FR-14)', async () => {
    state.session = company
    renderApp('/dn/tin')
    const table = await screen.findByRole('table', { name: 'Tin thực tập của doanh nghiệp' })
    await within(table).findByText('Thực tập sinh Backend')
    expect(within(table).getAllByRole('row')).toHaveLength(5)
    expect(within(table).getByText('Thiếu mô tả nhiệm vụ.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sửa tin Thực tập sinh Backend' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Sửa tin Thực tập sinh Web' })).not.toBeInTheDocument() // Published
    expect(screen.getByRole('link', { name: /Chờ duyệt/ })).toHaveTextContent('2')
  })

  it('filters by status through the URL', async () => {
    state.session = company
    renderApp('/dn/tin?trang-thai=bi-tu-choi')
    const table = await screen.findByRole('table')
    await within(table).findByText('Thực tập sinh Dữ liệu')
    expect(within(table).getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('link', { name: /Bị từ chối/ })).toHaveAttribute('aria-current', 'page')
  })
})

describe('C-03 Tạo tin thực tập', () => {
  async function openForm() {
    state.session = company
    const user = userEvent.setup()
    const utils = renderApp('/dn/tin/moi')
    await screen.findByRole('heading', { level: 1, name: 'Tạo tin thực tập' })
    await screen.findByLabelText(/Kỳ thực tập/)
    return { user, ...utils }
  }

  async function fill(user, overrides = {}) {
    const v = { term: 'HK1 2026–2027', title: 'Thực tập sinh Mobile', slots: '2', deadline: '1/12/2026', start: '4/1/2027', end: '26/3/2027', ...overrides }
    await user.selectOptions(screen.getByLabelText(/Kỳ thực tập/), v.term)
    await user.type(screen.getByLabelText(/^Vị trí/), v.title)
    await user.type(screen.getByLabelText(/Mô tả công việc/), 'Phát triển ứng dụng di động.')
    await user.type(screen.getByLabelText(/Yêu cầu và kỹ năng/), 'Kotlin hoặc Swift.')
    await user.type(screen.getByLabelText(/Số chỗ/), v.slots)
    await user.type(screen.getByLabelText(/Địa điểm/), 'TP. Thử Nghiệm')
    await user.selectOptions(screen.getByLabelText(/Hình thức làm việc/), 'Từ xa')
    for (const [label, value] of [[/Hạn nộp hồ sơ/, v.deadline], [/Ngày bắt đầu/, v.start], [/Ngày kết thúc/, v.end]]) {
      await user.type(screen.getByLabelText(label), value)
      await user.tab()
    }
  }

  it('shows the company name read-only and checks FR-10 dates before sending', async () => {
    const { user } = await openForm()
    expect(screen.getByLabelText('Doanh nghiệp')).toHaveValue('Công ty TNHH Công nghệ Lá Me')
    expect(screen.getByLabelText('Doanh nghiệp')).toHaveAttribute('readonly')
    await fill(user, { deadline: '10/1/2027' })
    await user.click(screen.getByRole('button', { name: 'Gửi tin để duyệt' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu thực tập.')
    expect(state.postings).toHaveLength(4)
  })

  it('creates a Pending posting and opens it with a confirmation (FR-09, FR-68)', async () => {
    const { user, router } = await openForm()
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Gửi tin để duyệt' }))
    expect(await screen.findByText('Đã gửi tin để duyệt. Trạng thái: Chờ duyệt.')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dn/tin/5')
    expect(state.postings[4]).toMatchObject({ title: 'Thực tập sinh Mobile', status: 'PENDING', workMode: 'REMOTE', applicationDeadline: '2026-12-01' })
  })

  it('shows the server’s refusal for a closed term under the term field (FR-79)', async () => {
    const { user } = await openForm()
    await fill(user, { term: 'Kỳ vừa đóng (thử)' })
    await user.click(screen.getByRole('button', { name: 'Gửi tin để duyệt' }))
    expect(await screen.findAllByText('Kỳ thực tập này đã đóng, không nhận tin mới.')).toHaveLength(2)
  })
})

describe('K-02 Duyệt tin thực tập', () => {
  it('opens on the Pending queue, oldest first, with the count in the sidebar', async () => {
    state.session = coordinator
    renderApp('/dpv/tin')
    const table = await screen.findByRole('table', { name: 'Tin thực tập cần duyệt' })
    await within(table).findByText('Thực tập sinh Backend')
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    await waitFor(() => expect(screen.getByRole('link', { name: /Duyệt tin thực tập, 2 tin chờ duyệt/ })).toBeInTheDocument())
  })

  it('publishes after confirmation and moves to the next Pending posting (FR-12, QueueNext)', async () => {
    state.session = coordinator
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/tin/1')
    await screen.findByRole('heading', { level: 1, name: 'Thực tập sinh Backend' })
    expect(screen.getByText('Tin 1/2 chờ duyệt')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Duyệt và đăng' }))
    const dialog = screen.getByRole('dialog', { name: /Duyệt và đăng tin/ })
    await user.click(within(dialog).getByRole('button', { name: 'Duyệt và đăng' }))

    await waitFor(() => expect(router.state.location.pathname).toBe('/dpv/tin/2'))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã duyệt và đăng tin “Thực tập sinh Backend”. Còn 1 tin chờ duyệt.')
    expect(state.postings[0].status).toBe('PUBLISHED')
  })

  it('requires a reason to reject and says when the queue is done (FR-12)', async () => {
    state.session = coordinator
    state.postings = state.postings.filter((p) => p.id !== 1)
    const user = userEvent.setup()
    renderApp('/dpv/tin/2')
    await screen.findByRole('heading', { level: 1, name: 'Thực tập sinh Kiểm thử' })
    await user.click(screen.getByRole('button', { name: 'Từ chối…' }))
    const dialog = screen.getByRole('dialog', { name: /Từ chối tin/ })
    await user.click(within(dialog).getByRole('button', { name: 'Từ chối tin' }))
    expect(within(dialog).getByText('Vui lòng nhập lý do.')).toBeInTheDocument()
    await user.type(within(dialog).getByLabelText(/Lý do từ chối/), 'Mô tả chưa rõ người hướng dẫn.')
    await user.click(within(dialog).getByRole('button', { name: 'Từ chối tin' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Đã từ chối tin “Thực tập sinh Kiểm thử”. Đã xử lý hết tin chờ duyệt.')
    expect(state.postings.find((p) => p.id === 2)).toMatchObject({ status: 'REJECTED', rejectionReason: 'Mô tả chưa rõ người hướng dẫn.' })
    expect(screen.getByText('Mô tả chưa rõ người hướng dẫn.', { selector: 'p' })).toBeInTheDocument()
  })

  it('explains when someone else decided first instead of failing silently', async () => {
    state.session = coordinator
    const user = userEvent.setup()
    renderApp('/dpv/tin/1')
    await screen.findByRole('heading', { level: 1, name: 'Thực tập sinh Backend' })
    state.postings[0].status = 'PUBLISHED' // decided in another tab meanwhile
    await user.click(screen.getByRole('button', { name: 'Duyệt và đăng' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Duyệt và đăng' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tin này không còn ở trạng thái Chờ duyệt.')
  })

  it('is a Coordinator screen: a Company user gets X-02', async () => {
    state.session = company
    renderApp('/dpv/tin')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' })).toBeInTheDocument()
  })
})

describe('posting form model', () => {
  it('mirrors FR-10 and sends numbers and ISO dates', () => {
    const values = { ...toValues(null), termId: '10', title: ' A ', description: 'B', requirements: 'C', slots: '0', location: 'D', workMode: 'ONSITE', applicationDeadline: '2027-01-05', startDate: '2027-01-04', endDate: '2027-01-04' }
    const errors = validate(values)
    expect(errors.slots).toBe('Số chỗ phải từ 1 trở lên.')
    expect(errors.applicationDeadline).toBe('Hạn nộp hồ sơ phải trước hoặc bằng ngày bắt đầu thực tập.')
    expect(errors.endDate).toBe('Ngày kết thúc phải sau ngày bắt đầu thực tập.')
    expect(validate({ ...values, slots: '3', applicationDeadline: '2027-01-04', endDate: '2027-03-01' })).toEqual({})
    expect(toBody({ ...values, slots: '3' }, 2)).toMatchObject({ termId: 10, title: 'A', slots: 3, version: 2 })
  })
})
