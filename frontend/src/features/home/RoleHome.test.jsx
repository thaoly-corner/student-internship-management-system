import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'

describe('role homes (DEC-07, M06)', () => {
  it('C-01 shows postings by status as links to the filtered list, with real zeros (FR-68)', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    renderApp('/dn')
    expect(await screen.findByRole('heading', { level: 1, name: 'Trang chủ' })).toBeInTheDocument()
    expect(screen.getByText('Công ty TNHH Công nghệ Lá Me')).toBeInTheDocument()
    const pending = await screen.findByRole('link', { name: 'Chờ duyệt 2 tin' })
    expect(pending).toHaveAttribute('href', '/dn/tin?trang-thai=cho-duyet')
    expect(screen.getByRole('link', { name: 'Đã đóng 0 tin' })).toHaveTextContent('0')
    expect(screen.getByRole('link', { name: 'Tạo tin thực tập' })).toHaveAttribute('href', '/dn/tin/moi')
  })

  it('C-01 lists rejected postings with their reason and a way to fix them', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    renderApp('/dn')
    const panel = await screen.findByRole('region', { name: 'Tin bị từ chối cần sửa' })
    expect(await within(panel).findByText('Lý do: Thiếu mô tả nhiệm vụ.')).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Sửa và gửi lại tin Thực tập sinh Dữ liệu' })).toHaveAttribute('href', '/dn/tin/4/sua')
  })

  it('C-01 says so when nothing needs fixing', async () => {
    state.session = ACCOUNTS['dn.test@sims.example.edu']
    state.postings = state.postings.filter((p) => p.status !== 'REJECTED')
    renderApp('/dn')
    const panel = await screen.findByRole('region', { name: 'Tin bị từ chối cần sửa' })
    expect(await within(panel).findByText('Không có tin nào bị từ chối.')).toBeInTheDocument()
  })

  it('K-01 shows what waits on the Coordinator; the count opens the K-02 queue (FR-65, part)', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    const user = userEvent.setup()
    const { router } = renderApp('/dpv')
    expect(await screen.findByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument()
    await waitFor(() => expect(screen.getByText('Kỳ đang mở: HK1 2026–2027, Kỳ vừa đóng (thử)')).toBeInTheDocument())
    const queue = screen.getByRole('region', { name: 'Tin chờ duyệt lâu nhất' })
    expect(await within(queue).findByRole('link', { name: 'Thực tập sinh Backend' })).toHaveAttribute('href', '/dpv/tin/1')
    await user.click(await screen.findByRole('link', { name: 'Tin chờ duyệt 2 tin chờ duyệt' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/dpv/tin'))
  })

  it('S-01 shows the own applications with status and decision date, and the I2 shortcuts (FR-22, M07)', async () => {
    state.session = ACCOUNTS['sv.test@sims.example.edu']
    renderApp('/sv')
    expect(await screen.findByRole('heading', { level: 1, name: 'Trang chủ' })).toBeInTheDocument()
    const panel = screen.getByRole('region', { name: 'Đơn ứng tuyển' })
    await within(panel).findByText('Thực tập sinh Web')
    expect(within(panel).getAllByRole('listitem')).toHaveLength(2) // only this student's two applications
    expect(within(panel).getByText('Chờ xét duyệt')).toBeInTheDocument()
    expect(within(panel).getByText('Bị từ chối')).toBeInTheDocument()
    expect(within(panel).getByText('04/11/2026')).toBeInTheDocument() // decision date
    const shortcuts = screen.getByRole('region', { name: 'Lối tắt' })
    expect(within(shortcuts).getByRole('link', { name: 'Hồ sơ của tôi' })).toHaveAttribute('href', '/sv/ho-so')
    expect(within(shortcuts).getByRole('link', { name: 'Tin thực tập' })).toHaveAttribute('href', '/sv/tin')
    expect(within(shortcuts).getByRole('link', { name: 'Đơn ứng tuyển của tôi' })).toHaveAttribute('href', '/sv/don')
  })

  it('S-01 says so when the student has not applied yet', async () => {
    state.session = ACCOUNTS['sv.test@sims.example.edu']
    state.applications = []
    renderApp('/sv')
    expect(await screen.findByText('Bạn chưa nộp đơn ứng tuyển nào.')).toBeInTheDocument()
  })

  it('K-01 counts Pending applications and the count opens K-03 (FR-65, part)', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    const user = userEvent.setup()
    const { router } = renderApp('/dpv')
    await user.click(await screen.findByRole('link', { name: 'Đơn chờ xét duyệt 2 đơn chờ xét duyệt' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/dpv/don'))
  })
})
