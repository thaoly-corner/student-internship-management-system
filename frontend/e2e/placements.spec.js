import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const password = process.env.SIMS_SEED_PASSWORD
async function post(page, path, data) {
  await page.request.get('/api/v1/auth/csrf')
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value
  return page.request.post(`/api/v1${path}`, { headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) }, data })
}
async function loginApi(page, email) { expect((await post(page, '/auth/login', { email, password })).status()).toBe(200) }
async function login(page, email, home) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(home)
}
async function a11y(page) {
  const result = await new AxeBuilder({ page }).analyze()
  expect(result.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id)).toEqual([])
}
const after = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)

test('M09 · assign a Lecturer, check scoped homes/lists, cancel with reason and retain audit/history', async ({ page }, info) => {
  test.setTimeout(90000) // four roles, axe passes and screenshots in one scenario
  const title = `M09 ${info.project.name} ${Date.now()}`
  await loginApi(page, 'dn.nguyen.vantai@sims.example.edu')
  const terms = await (await page.request.get('/api/v1/terms')).json()
  const created = await post(page, '/postings', { termId: terms.find((t) => t.status === 'OPEN').id, title,
    description: 'Vị trí kiểm tra luồng quản lý thực tập.', requirements: 'Java, SQL.', slots: 1, location: 'TP. Thử Nghiệm', workMode: 'HYBRID',
    applicationDeadline: after(3), startDate: after(30), endDate: after(90) })
  expect(created.status()).toBe(201)
  const posting = await created.json()
  await loginApi(page, 'dpv.pham.thuha@sims.example.edu')
  expect((await post(page, `/postings/${posting.id}/publish`, { version: posting.version })).status()).toBe(200)
  await loginApi(page, 'sv.2212357@sims.example.edu')
  const applied = await post(page, `/postings/${posting.id}/applications`)
  expect(applied.status()).toBe(201)
  const application = await applied.json()
  await loginApi(page, 'dpv.pham.thuha@sims.example.edu')
  const approved = await post(page, `/applications/${application.id}/approve`, { version: application.version })
  expect(approved.status()).toBe(200)
  const detail = await approved.json()
  const placementId = detail.placement.id
  await post(page, '/auth/logout')

  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.getByRole('link', { name: /^Cần phân công giảng viên \d+ thực tập$/ }).click()
  await page.getByLabel('Tìm thực tập').fill('2212357')
  await page.getByRole('button', { name: 'Tìm kiếm', exact: true }).click()
  await page.getByRole('link', { name: 'Dương Minh Trí', exact: true }).click()
  await expect(page).toHaveURL(`/dpv/thuc-tap/${placementId}?muc=tien-do`) // DEC-17: K-06 opens on Tiến độ
  await a11y(page)
  await page.getByRole('link', { name: 'Thao tác điều phối' }).click()
  await page.getByRole('button', { name: 'Phân công', exact: true }).click()
  await page.getByRole('combobox', { name: /Giảng viên hướng dẫn/ }).selectOption({ label: 'TS. Nguyễn Thị Mai' })
  await page.getByRole('button', { name: 'Lưu phân công' }).click()
  await expect(page.getByRole('status')).toContainText('Đã phân công giảng viên hướng dẫn.')
  await page.getByText('Lịch sử thao tác', { exact: true }).click() // folded by default
  await expect(page.getByRole('list', { name: 'Lịch sử thao tác' })).toContainText('Phân công giảng viên')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Phân công', exact: true })).toHaveCount(0)
  await a11y(page)
  await page.screenshot({ path: `test-results/m09-k06-${info.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await login(page, 'gv.nguyen.thimai@sims.example.edu', '/gv')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Sinh viên hướng dẫn' }).click()
  await expect(page.getByRole('table', { name: 'Sinh viên hướng dẫn' })).toContainText(title)
  await a11y(page)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await login(page, 'dn.nguyen.vantai@sims.example.edu', '/dn')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Sinh viên thực tập' }).click()
  await expect(page.getByRole('table', { name: 'Sinh viên thực tập tại công ty' })).toContainText(title)
  await a11y(page)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await login(page, 'sv.2212357@sims.example.edu', '/sv')
  await expect(page.getByRole('region', { name: 'Thực tập trong kỳ đang mở' })).toContainText(title)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.goto(`/dpv/thuc-tap/${placementId}?muc=thao-tac`)
  await page.getByRole('button', { name: 'Hủy thực tập…' }).click()
  await a11y(page)
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Hủy thực tập', exact: true }).click()
  await expect(dialog).toContainText('Vui lòng nhập lý do.')
  await dialog.getByLabel(/Lý do hủy/).fill('Sinh viên thay đổi kế hoạch thực tập.')
  await dialog.getByRole('button', { name: 'Hủy thực tập', exact: true }).click()
  await expect(page.getByText('Thực tập đã hoàn thành hoặc đã hủy · chỉ xem.')).toBeVisible()
  await page.reload()
  await page.getByText('Lịch sử thao tác', { exact: true }).click() // folded by default
  await expect(page.getByRole('list', { name: 'Lịch sử thao tác' })).toContainText('Sinh viên thay đổi kế hoạch thực tập.')
  await expect(page.getByRole('button', { name: 'Hủy thực tập…' })).toHaveCount(0)
  await a11y(page)
  await page.screenshot({ path: `test-results/m09-cancelled-${info.project.name}.png`, fullPage: true })
})
