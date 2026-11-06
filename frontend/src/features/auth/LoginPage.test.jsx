import { describe, expect, it } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, PASSWORD, state } from '../../test/server.js'
import { safeDestination, validateLogin } from './LoginPage.jsx'

async function fillAndSubmit(user, email, password) {
  if (email !== undefined) await user.type(screen.getByLabelText(/Email trường/), email)
  if (password !== undefined) await user.type(screen.getByLabelText(/Mật khẩu/), password)
  await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}

describe('X-01 Đăng nhập', () => {
  it('shows Vietnamese field errors and sends nothing when the form is empty or malformed', async () => {
    const user = userEvent.setup()
    renderApp('/dang-nhap')
    await screen.findByRole('heading', { level: 1, name: 'Đăng nhập' })

    await fillAndSubmit(user)
    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('Chưa đăng nhập được. Vui lòng sửa 2 lỗi:')
    expect(screen.getAllByText('Vui lòng nhập email.')).toHaveLength(2) // summary link + field line
    expect(screen.getByLabelText(/Email trường/)).toHaveAttribute('aria-invalid', 'true')
    expect(state.session).toBeNull()

    await user.type(screen.getByLabelText(/Email trường/), 'khong-phai-email')
    await user.type(screen.getByLabelText(/Mật khẩu/), 'x')
    await user.click(screen.getByRole('button', { name: 'Đăng nhập' }))
    expect(await screen.findAllByText('Email không đúng định dạng.')).toHaveLength(2)
  })

  it('shows the server’s generic message for wrong credentials and clears the password (FR-01)', async () => {
    const user = userEvent.setup()
    renderApp('/dang-nhap')
    await screen.findByRole('heading', { name: 'Đăng nhập' })
    await fillAndSubmit(user, 'sv.test@sims.example.edu', 'sai-mat-khau')

    expect(await screen.findByRole('alert')).toHaveTextContent('Email hoặc mật khẩu không đúng.')
    expect(screen.getByLabelText(/Mật khẩu/)).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeEnabled()
  })

  it('opens the role home after a successful login (FR-01)', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/dang-nhap')
    await screen.findByRole('heading', { name: 'Đăng nhập' })
    await fillAndSubmit(user, 'dpv.test@sims.example.edu', PASSWORD)

    expect(await screen.findByRole('heading', { level: 1, name: 'Tổng quan' })).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/dpv')
    expect(screen.getByText('ThS. Phạm Thu Hà', { selector: 'p' })).toBeInTheDocument() // the sidebar user block
    expect(screen.getByRole('navigation', { name: 'Điều hướng chính' })).toBeInTheDocument()
  })

  it('returns to the page the user asked for when it belongs to their role', async () => {
    const user = userEvent.setup()
    const { router } = renderApp('/sv')
    await screen.findByRole('heading', { name: 'Đăng nhập' })
    expect(router.state.location.pathname).toBe('/dang-nhap')
    await fillAndSubmit(user, 'sv.test@sims.example.edu', PASSWORD)
    await waitFor(() => expect(router.state.location.pathname).toBe('/sv'))
  })

  it('shows why the user is on the login page after logout or expiry', async () => {
    renderApp('/dang-nhap?ly-do=dang-xuat')
    expect(await screen.findByRole('status')).toHaveTextContent('Bạn đã đăng xuất.')
  })

  it('keeps an already signed-in user out of the login page', async () => {
    state.session = ACCOUNTS['sv.test@sims.example.edu']
    const { router } = renderApp('/dang-nhap')
    await waitFor(() => expect(router.state.location.pathname).toBe('/sv'))
  })
})

describe('login helpers', () => {
  it('validates required fields and email format', () => {
    expect(validateLogin({ email: '', password: '' })).toEqual({ email: 'Vui lòng nhập email.', password: 'Vui lòng nhập mật khẩu.' })
    expect(validateLogin({ email: 'a@b', password: 'x' })).toEqual({ email: 'Email không đúng định dạng.' })
    expect(validateLogin({ email: '  a@b.vn ', password: 'x' })).toEqual({})
  })

  it('only follows same-app paths inside the user’s own section', () => {
    expect(safeDestination('/sv', 'STUDENT')).toBe('/sv')
    expect(safeDestination('/dpv', 'STUDENT')).toBe('/sv')
    expect(safeDestination('//evil.example', 'STUDENT')).toBe('/sv')
    expect(safeDestination('https://evil.example', 'COMPANY')).toBe('/dn')
    expect(safeDestination('/dang-nhap', 'LECTURER')).toBe('/gv')
    expect(safeDestination(null, 'COORDINATOR')).toBe('/dpv')
  })
})
