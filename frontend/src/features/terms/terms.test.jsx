import { beforeEach, describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, server, state } from '../../test/server.js'

beforeEach(() => { state.session = ACCOUNTS['dpv.test@sims.example.edu'] })

async function fill(user, name = 'HK2 2026–2027') {
  await user.type(await screen.findByLabelText(/Tên kỳ thực tập/), name)
  for (const [label, value] of [[/^Ngày bắt đầu/, '01/02/2027'], [/^Ngày kết thúc/, '30/06/2027'], [/^Ngày mở nhận đơn/, '01/01/2027'], [/^Ngày đóng nhận đơn/, '31/01/2027']]) {
    await user.type(screen.getByLabelText(label), value); await user.tab()
  }
}

describe('M10 · terms and closing postings', () => {
  it('K-08 creates a term from the Vietnamese form and returns to its persisted list', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/ky/moi')
    await screen.findByRole('heading', { name: 'Tạo kỳ thực tập', level: 1 })
    await fill(user)
    await user.click(screen.getByRole('button', { name: 'Tạo kỳ thực tập' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã tạo kỳ thực tập. Trạng thái: Đang mở.')
    await waitFor(() => expect(router.state.location.pathname).toBe('/dpv/ky'))
    expect(await screen.findByRole('link', { name: 'HK2 2026–2027', exact: true })).toBeInTheDocument()
    expect(state.terms.at(-1).status).toBe('OPEN')
  })

  it('K-08 checks mandatory fields and ordering before saving', async () => {
    const user = userEvent.setup()
    renderApp('/dpv/ky/moi')
    await user.click(await screen.findByRole('button', { name: 'Tạo kỳ thực tập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Vui lòng sửa 5 lỗi')
    await fill(user)
    const end = screen.getByLabelText(/^Ngày kết thúc/)
    await user.clear(end); await user.type(end, '01/01/2027'); await user.tab()
    await user.click(screen.getByRole('button', { name: 'Tạo kỳ thực tập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ngày kết thúc phải sau ngày bắt đầu')
    expect(state.terms).toHaveLength(2)
  })

  it('K-08 shows duplicate-name server errors beside the field and in the summary', async () => {
    const user = userEvent.setup()
    renderApp('/dpv/ky/moi')
    await fill(user, 'HK1 2026–2027')
    await user.click(screen.getByRole('button', { name: 'Tạo kỳ thực tập' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Tên kỳ thực tập đã được sử dụng.')
    expect(screen.getByLabelText(/Tên kỳ thực tập/)).toHaveAttribute('aria-invalid', 'true')
  })

  it('K-08 edits a closed term without reopening it', async () => {
    state.terms[0].status = 'CLOSED'
    const user = userEvent.setup()
    renderApp('/dpv/ky/10/sua')
    const name = await screen.findByLabelText(/Tên kỳ thực tập/)
    await user.clear(name); await user.type(name, 'Kỳ cũ đã cập nhật')
    await user.click(screen.getByRole('button', { name: 'Lưu kỳ thực tập' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu kỳ thực tập.')
    expect(state.terms[0]).toMatchObject({ name: 'Kỳ cũ đã cập nhật', status: 'CLOSED', version: 1 })
  })

  it('K-08 confirms close and reopen, preserving the row and its metadata', async () => {
    const user = userEvent.setup()
    renderApp('/dpv/ky')
    await user.click(await screen.findByRole('button', { name: 'Đóng kỳ HK1 2026–2027' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('dữ liệu vẫn xem được')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Đóng kỳ', exact: true }))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã đóng kỳ HK1 2026–2027.')
    await user.click(await screen.findByRole('button', { name: 'Mở kỳ HK1 2026–2027' }))
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Mở kỳ', exact: true }))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã mở kỳ HK1 2026–2027.')
    expect(state.terms[0].version).toBe(2)
  })

  it('K-08 preserves unsaved edits until leaving is explicitly confirmed', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/ky/moi')
    await user.type(await screen.findByLabelText(/Tên kỳ thực tập/), 'Chưa lưu')
    await user.click(screen.getByRole('link', { name: 'Về danh sách' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('Các thay đổi chưa được lưu')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Ở lại' }))
    expect(router.state.location.pathname).toBe('/dpv/ky/moi')
    expect(screen.getByLabelText(/Tên kỳ thực tập/)).toHaveValue('Chưa lưu')
  })

  it('C-02 closes a Published posting after confirmation and refreshes the counts/row', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    const user = userEvent.setup()
    renderApp('/dn/tin')
    await user.click(await screen.findByRole('button', { name: 'Đóng tin Thực tập sinh Web' }))
    expect(screen.getByRole('dialog')).toHaveTextContent('không nhận đơn mới')
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Đóng tin', exact: true }))
    expect(await screen.findByRole('status')).toHaveTextContent('Đã đóng tin')
    expect(state.postings.find((p) => p.id === 3).status).toBe('CLOSED')
    // The row updates after the list refetch, which can land just after the notice.
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Đóng tin Thực tập sinh Web' })).not.toBeInTheDocument())
  })

  it('close-posting stale errors remain inside the confirmation dialog', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    const user = userEvent.setup()
    renderApp('/dn/tin')
    await user.click(await screen.findByRole('button', { name: 'Đóng tin Thực tập sinh Web' }))
    state.postings.find((p) => p.id === 3).version = 2
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Đóng tin', exact: true }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Dữ liệu đã thay đổi.')
  })

  it('K-02 filters historical postings by term and preserves the term across status tabs', async () => {
    state.postings[3].term = { id: 99, name: 'Kỳ vừa đóng (thử)', status: 'CLOSED' }
    const user = userEvent.setup()
    const { router } = renderApp('/dpv/tin?trang-thai=tat-ca')
    await screen.findByRole('option', { name: 'Kỳ vừa đóng (thử)' })
    await user.selectOptions(await screen.findByLabelText('Kỳ thực tập'), '99')
    expect(await screen.findByRole('link', { name: 'Thực tập sinh Dữ liệu' })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole('link', { name: 'Thực tập sinh Web' })).not.toBeInTheDocument())
    await user.click(await screen.findByRole('link', { name: /^Bị từ chối/ }))
    expect(router.state.location.search).toContain('ky=99')
  })

  it('term list failures can be retried', async () => {
    server.use(http.get('/api/v1/terms', () => HttpResponse.json({}, { status: 500 })))
    const user = userEvent.setup()
    renderApp('/dpv/ky')
    expect(await screen.findByText('Không tải được danh sách kỳ thực tập.')).toBeInTheDocument()
    server.resetHandlers(); await user.click(screen.getByRole('button', { name: 'Thử lại' }))
    expect(await screen.findByRole('link', { name: 'HK1 2026–2027', exact: true })).toBeInTheDocument()
  })

  it.each(['sv', 'dn', 'gv'])('the route guard refuses %s access to K-08', async (prefix) => {
    state.session = ACCOUNTS[`${prefix}.test@sims.example.edu`]
    renderApp('/dpv/ky')
    expect(await screen.findByRole('heading', { name: 'Không có quyền truy cập' })).toBeInTheDocument()
  })
})
