import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../test/renderApp.jsx'
import { ACCOUNTS, state } from '../test/server.js'

const student = ACCOUNTS['sv.test@sims.example.edu']

describe('route guards and X-02', () => {
  it('sends a visitor without a session to the login page (FR-02)', async () => {
    const { router } = renderApp('/dpv')
    await screen.findByRole('heading', { name: 'Đăng nhập' })
    expect(router.state.location.pathname).toBe('/dang-nhap')
    expect(router.state.location.search).toContain('tiep=%2Fdpv')
  })

  it('shows "Không có quyền truy cập" when a user opens another role’s section (FR-04)', async () => {
    state.session = student
    const { router } = renderApp('/dpv')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dpv')
    expect(screen.getByRole('link', { name: 'Về trang chủ' })).toHaveAttribute('href', '/sv')
    expect(screen.queryByRole('link', { name: 'Tổng quan' })).not.toBeInTheDocument() // the student's nav only
  })

  it('shows "Không tìm thấy trang" for an unknown path, inside the shell when signed in', async () => {
    state.session = student
    renderApp('/khong-co-trang-nay')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBeInTheDocument()
  })

  it('offers a fresh login on the session-expired page', async () => {
    renderApp('/loi/401')
    expect(await screen.findByRole('heading', { level: 1, name: 'Phiên đăng nhập đã hết hạn' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đăng nhập lại' })).toHaveAttribute('href', '/dang-nhap?ly-do=het-han')
  })

  it('logs out: ends the session and returns to the login page with a notice (FR-02)', async () => {
    state.session = student
    const user = userEvent.setup()
    const { router } = renderApp('/sv')
    await screen.findByRole('heading', { level: 1, name: 'Trang chủ' })
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Bạn đã đăng xuất.')
    expect(router.state.location.pathname).toBe('/dang-nhap')
    expect(state.session).toBeNull()
  })

  it('keeps the user signed in and says so when logout cannot reach the server', async () => {
    state.session = student
    state.failLogout = true
    const user = userEvent.setup()
    renderApp('/sv')
    await screen.findByRole('heading', { level: 1, name: 'Trang chủ' })
    await user.click(screen.getByRole('button', { name: 'Đăng xuất' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Chưa đăng xuất được. Vui lòng thử lại.')
    await waitFor(() => expect(screen.getByRole('button', { name: 'Đăng xuất' })).toBeEnabled())
  })

  it('routes "/" to the signed-in role’s home', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    const { router } = renderApp('/')
    await waitFor(() => expect(router.state.location.pathname).toBe('/dpv'))
  })
})
