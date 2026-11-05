import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M04 S-02 against the real stack and the seeded database. Each test restores what it changed, so the suite can
// run repeatedly on one seed. Uses sv.2212347 (Đặng Thu Trang) so other specs' accounts are untouched.
const PASSWORD = process.env.SIMS_SEED_PASSWORD
const EMAIL = 'sv.2212347@sims.example.edu'

async function signIn(page) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(EMAIL)
  await page.getByLabel(/Mật khẩu/).fill(PASSWORD)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL('/sv')
}

async function openProfile(page) {
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Hồ sơ của tôi' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Hồ sơ của tôi' })).toBeVisible()
  await expect(page.getByLabel(/Mã số sinh viên/)).toHaveValue('2212347')
}

async function saveSkills(page, value) {
  await page.getByLabel(/Kỹ năng/).fill(value)
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByRole('status')).toContainText('Đã lưu hồ sơ.')
}

test('FR-05/FR-07 · a student edits their profile and the change survives reload, logout and login', async ({ page }, info) => {
  await signIn(page)
  await openProfile(page)
  await expect(page.getByLabel(/Họ và tên/)).toHaveValue('Đặng Thu Trang')
  const original = await page.getByLabel(/Kỹ năng/).inputValue()

  const AxeResults = await new AxeBuilder({ page }).analyze()
  expect(AxeResults.violations.filter((v) => ['critical', 'serious'].includes(v.impact)).map((v) => v.id)).toEqual([])
  await page.screenshot({ path: `test-results/s02-${info.project.name}.png`, fullPage: true })

  await saveSkills(page, 'C, hệ thống nhúng, Rust')
  await page.reload()
  await expect(page.getByLabel(/Kỹ năng/)).toHaveValue('C, hệ thống nhúng, Rust')

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('status')).toContainText('Bạn đã đăng xuất.')
  await signIn(page)
  await openProfile(page)
  await expect(page.getByLabel(/Kỹ năng/)).toHaveValue('C, hệ thống nhúng, Rust')

  await saveSkills(page, original) // restore the seed value
})

test('FR-06 · the server refuses a student ID that belongs to someone else and a missing mandatory field', async ({ page }, info) => {
  await signIn(page)
  await openProfile(page)

  await page.getByLabel(/Mã số sinh viên/).fill('2212345') // Trần Thị Bảo Ngọc's ID in the seed
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByRole('alert')).toContainText('Mã số sinh viên đã được sử dụng.')
  await expect(page.getByLabel(/Mã số sinh viên/)).toHaveAttribute('aria-invalid', 'true')
  await page.screenshot({ path: `test-results/s02-duplicate-${info.project.name}.png`, fullPage: true })

  await page.getByLabel(/Mã số sinh viên/).fill('2212347')
  await page.getByLabel(/Lớp/).fill('')
  await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
  await expect(page.getByRole('alert')).toContainText('Vui lòng nhập lớp.')

  // Nothing was saved: a reload shows the stored values.
  page.once('dialog', (dialog) => dialog.accept()) // the browser's unsaved-changes prompt on reload
  await page.reload()
  await expect(page.getByLabel(/Mã số sinh viên/)).toHaveValue('2212347')
  await expect(page.getByLabel(/Lớp/)).toHaveValue('MT22KT01')
})

test('S-02 · leaving with unsaved changes asks first', async ({ page }) => {
  await signIn(page)
  await openProfile(page)
  await page.getByLabel(/Số điện thoại/).fill('0900000000')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Trang chủ' }).click()
  const dialog = page.getByRole('dialog', { name: 'Rời trang khi chưa lưu?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Rời trang' }).click()
  await expect(page).toHaveURL('/sv')
})
