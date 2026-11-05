import { describe, expect, it } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from '../../test/renderApp.jsx'
import { ACCOUNTS, state } from '../../test/server.js'
import { isDirty, toBody, toValues, validate } from './profileForm.js'

const student = ACCOUNTS['sv.test@sims.example.edu']

async function openProfile() {
  state.session = student
  const user = userEvent.setup()
  const utils = renderApp('/sv/ho-so')
  await screen.findByRole('heading', { level: 1, name: 'Hồ sơ của tôi' })
  await screen.findByDisplayValue('2212345')
  return { user, ...utils }
}

describe('S-02 Hồ sơ của tôi', () => {
  it('loads the student’s own profile into the form, with Save disabled until something changes (FR-05)', async () => {
    await openProfile()
    expect(screen.getByLabelText(/Mã số sinh viên/)).toHaveValue('2212345')
    expect(screen.getByLabelText(/Email trường/)).toHaveAccessibleDescription('Đây cũng là email đăng nhập.')
    expect(screen.getByLabelText(/Số điện thoại/)).toHaveValue('')
    const save = screen.getByRole('button', { name: 'Lưu hồ sơ' })
    expect(save).toBeDisabled()
    expect(save).toHaveAccessibleDescription('Chưa có thay đổi nào để lưu.')
  })

  it('saves a change, shows a confirmation and keeps the saved values (FR-05, FR-68)', async () => {
    const { user } = await openProfile()
    const className = screen.getByLabelText(/Lớp/)
    await user.clear(className)
    await user.type(className, 'MT22KH05')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    expect(await screen.findByRole('status')).toHaveTextContent('Đã lưu hồ sơ.')
    expect(state.profile.className).toBe('MT22KH05')
    expect(state.profile.version).toBe(1)
    expect(screen.getByLabelText(/Lớp/)).toHaveValue('MT22KH05')
    expect(screen.getByRole('button', { name: 'Lưu hồ sơ' })).toBeDisabled()
  })

  it('checks mandatory fields before sending anything (FR-06)', async () => {
    const { user } = await openProfile()
    await user.clear(screen.getByLabelText(/Mã số sinh viên/))
    await user.clear(screen.getByLabelText(/Ngành/))
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    const summary = await screen.findByRole('alert')
    expect(summary).toHaveTextContent('Chưa lưu được. Vui lòng sửa 2 lỗi:')
    expect(within(summary).getByRole('link', { name: 'Vui lòng nhập mã số sinh viên.' })).toHaveAttribute('href', '#ho-so-studentCode')
    expect(screen.getByLabelText(/Ngành/)).toHaveAttribute('aria-invalid', 'true')
    expect(state.profileSaves).toBe(0)
  })

  it('shows the server’s uniqueness errors under the right fields (FR-06)', async () => {
    const { user } = await openProfile()
    const code = screen.getByLabelText(/Mã số sinh viên/)
    await user.clear(code)
    await user.type(code, '2212346')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    expect(await screen.findAllByText('Mã số sinh viên đã được sử dụng.')).toHaveLength(2) // summary + field
    expect(screen.getByLabelText(/Mã số sinh viên/)).toHaveAttribute('aria-invalid', 'true')
    expect(state.profileSaves).toBe(0)
  })

  it('asks before changing the login email, then updates the name in the shell (PA-21)', async () => {
    const { user } = await openProfile()
    const email = screen.getByLabelText(/Email trường/)
    await user.clear(email)
    await user.type(email, 'ngoc.moi@sims.example.edu')
    const name = screen.getByLabelText(/Họ và tên/)
    await user.clear(name)
    await user.type(name, 'Trần Bảo Ngọc')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    const dialog = screen.getByRole('dialog', { name: 'Đổi email đăng nhập?' })
    expect(dialog).toHaveTextContent('Sau khi lưu, bạn sẽ đăng nhập bằng email ngoc.moi@sims.example.edu.')
    expect(state.profileSaves).toBe(0)
    await user.click(within(dialog).getByRole('button', { name: 'Đổi email và lưu' }))

    expect(await screen.findByText('Đã lưu hồ sơ.')).toBeInTheDocument()
    expect(state.profile.email).toBe('ngoc.moi@sims.example.edu')
    await waitFor(() => expect(screen.getByText('Trần Bảo Ngọc', { selector: 'p' })).toBeInTheDocument())
  })

  it('explains a stale save and offers to reload instead of overwriting', async () => {
    const { user } = await openProfile()
    state.profile = { ...state.profile, className: 'MT22KH09', version: 4 } // saved meanwhile in another tab
    const className = screen.getByLabelText(/Lớp/)
    await user.clear(className)
    await user.type(className, 'MT22KH05')
    await user.click(screen.getByRole('button', { name: 'Lưu hồ sơ' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Hồ sơ đã được người khác cập nhật. Vui lòng tải lại.')
    await user.click(screen.getByRole('button', { name: 'Tải lại hồ sơ' }))
    await waitFor(() => expect(screen.getByLabelText(/Lớp/)).toHaveValue('MT22KH09'))
  })

  it('warns before leaving with unsaved changes, and stays when asked', async () => {
    const { user, router } = await openProfile()
    await user.type(screen.getByLabelText(/Kỹ năng/), ', Docker')
    await user.click(screen.getByRole('link', { name: 'Trang chủ' }))

    const dialog = await screen.findByRole('dialog', { name: 'Rời trang khi chưa lưu?' })
    await user.click(within(dialog).getByRole('button', { name: 'Ở lại' }))
    expect(router.state.location.pathname).toBe('/sv/ho-so')
    expect(screen.getByLabelText(/Kỹ năng/)).toHaveValue('Java, Docker')

    await user.click(screen.getByRole('link', { name: 'Trang chủ' }))
    await user.click(within(await screen.findByRole('dialog', { name: 'Rời trang khi chưa lưu?' })).getByRole('button', { name: 'Rời trang' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/sv'))
  })

  it('is a Student screen: other roles get X-02', async () => {
    state.session = ACCOUNTS['dpv.test@sims.example.edu']
    renderApp('/sv/ho-so')
    expect(await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' })).toBeInTheDocument()
  })
})

describe('profile form model', () => {
  it('trims, sends blank optional fields as null and mirrors the server checks', () => {
    const values = toValues({ studentCode: ' 2212345 ', fullName: 'A', email: 'a@b.vn', className: 'L', major: 'N', phone: ' ', skills: null })
    expect(toBody(values, 3)).toEqual({ studentCode: '2212345', fullName: 'A', email: 'a@b.vn', className: 'L', major: 'N', phone: null, skills: null, version: 3 })
    expect(validate({ ...values, email: 'sai' }).email).toBe('Email không đúng định dạng.')
    expect(validate({ ...values, phone: '0'.repeat(21) }).phone).toBe('Số điện thoại tối đa 20 ký tự.')
    expect(isDirty(values, { ...values, major: ' N ' })).toBe(false)
  })
})
