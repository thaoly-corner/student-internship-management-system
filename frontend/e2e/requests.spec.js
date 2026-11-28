import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M14 against the real stack (FR-33, FR-74, FR-77, FR-65 part; PA-20, PA-27). Like the M09 spec it creates its own
// placement for sv.2212357 (whose seeded placement is cancelled) and ends by cancelling it, so runs are repeatable.
const password = process.env.SIMS_SEED_PASSWORD
async function csrf(page) {
  await page.request.get('/api/v1/auth/csrf')
  return decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
}
async function post(page, path, data) {
  return page.request.post(`/api/v1${path}`, { headers: { 'X-XSRF-TOKEN': await csrf(page) }, data })
}
async function loginApi(page, email) { expect((await post(page, '/auth/login', { email, password })).status()).toBe(200) }
async function login(page, email, home) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(home)
}
async function logout(page) {
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page).toHaveURL(/dang-nhap/)
}
async function a11y(page) {
  const result = await new AxeBuilder({ page }).analyze()
  expect(result.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id)).toEqual([])
}
const after = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)

test('M14 · change Lecturer, cancellation request declined then accepted', async ({ page }, info) => {
  const title = `M14 ${info.project.name} ${Date.now()}`
  await loginApi(page, 'dn.nguyen.vantai@sims.example.edu')
  const terms = await (await page.request.get('/api/v1/terms')).json()
  const created = await post(page, '/postings', { termId: terms.find((t) => t.status === 'OPEN').id, title,
    description: 'Vị trí kiểm tra yêu cầu hủy.', requirements: 'Java.', slots: 1, location: 'TP. Thử Nghiệm', workMode: 'HYBRID',
    applicationDeadline: after(3), startDate: after(30), endDate: after(90) })
  const posting = await created.json()
  await loginApi(page, 'dpv.pham.thuha@sims.example.edu')
  await post(page, `/postings/${posting.id}/publish`, { version: posting.version })
  await loginApi(page, 'sv.2212357@sims.example.edu')
  const application = await (await post(page, `/postings/${posting.id}/applications`)).json()
  await loginApi(page, 'dpv.pham.thuha@sims.example.edu')
  const lecturers = await (await page.request.get('/api/v1/lecturers')).json()
  const phuc = lecturers.find((l) => l.fullName === 'TS. Lê Hoàng Phúc')
  const decided = await (await post(page, `/applications/${application.id}/approve`, { version: application.version, lecturerId: phuc.id })).json()
  const placementId = decided.placement.id
  await post(page, '/auth/logout')

  // FR-33: the Coordinator changes the Lecturer in K-06; the previous Lecturer loses access (PA-20).
  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.goto(`/dpv/thuc-tap/${placementId}?muc=thao-tac`)
  await page.getByRole('button', { name: 'Đổi', exact: true }).click()
  await page.getByLabel(/Giảng viên mới/).selectOption({ label: 'TS. Nguyễn Thị Mai' })
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page.getByText('Đã đổi giảng viên hướng dẫn. Giảng viên trước không còn truy cập thực tập này.')).toBeVisible()
  await logout(page)
  await loginApi(page, 'gv.le.hoangphuc@sims.example.edu')
  expect((await page.request.get(`/api/v1/placements/${placementId}`)).status()).toBe(404)
  await loginApi(page, 'gv.nguyen.thimai@sims.example.edu')
  expect((await page.request.get(`/api/v1/placements/${placementId}`)).status()).toBe(200)
  await post(page, '/auth/logout')

  // FR-77: the Student sends a request from S-06.
  await login(page, 'sv.2212357@sims.example.edu', '/sv')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Kỳ thực tập của tôi' }).click()
  await page.getByRole('button', { name: 'Gửi yêu cầu hủy' }).click()
  await page.getByLabel(/^Lý do/).fill('Gia đình chuyển nơi ở (kiểm thử).')
  await page.getByRole('button', { name: 'Gửi yêu cầu', exact: true }).click()
  await expect(page.getByText(/Đang chờ điều phối viên xử lý\./)).toBeVisible()
  await a11y(page)
  const second = await post(page, `/placements/${placementId}/cancellation-requests`, { reason: 'Lần hai' })
  expect(second.status()).toBe(409)
  await logout(page)

  // K-01 count → K-05 tab → K-06 decline with a note.
  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.getByRole('link', { name: /Yêu cầu hủy đang mở/ }).click()
  await expect(page).toHaveURL(/nhom=yeu-cau-huy/)
  await page.goto(`/dpv/thuc-tap/${placementId}?muc=thao-tac`)
  // The reason is in the notice and also in the folded history (DEC-17): check the one that is shown.
  await expect(page.getByText('Lý do: Gia đình chuyển nơi ở (kiểm thử).').filter({ visible: true })).toBeVisible()
  await page.getByRole('button', { name: 'Từ chối yêu cầu' }).click()
  const dialog = page.getByRole('dialog', { name: /Từ chối yêu cầu hủy/ })
  await dialog.getByLabel(/Ghi chú từ chối/).fill('Còn ít tuần, nên hoàn thành.')
  await dialog.getByRole('button', { name: 'Từ chối yêu cầu' }).click()
  await expect(page.getByText('Đã từ chối yêu cầu hủy. Sinh viên sẽ thấy ghi chú của bạn.')).toBeVisible()
  await a11y(page)
  await logout(page)

  await login(page, 'sv.2212357@sims.example.edu', '/sv')
  await page.goto('/sv/thuc-tap')
  await expect(page.getByText('Yêu cầu trước đã bị từ chối · Ghi chú: Còn ít tuần, nên hoàn thành.')).toBeVisible()
  await page.getByRole('button', { name: 'Gửi yêu cầu hủy' }).click()
  await page.getByLabel(/^Lý do/).fill('Nhận học bổng trao đổi (kiểm thử).')
  await page.getByRole('button', { name: 'Gửi yêu cầu', exact: true }).click()
  await expect(page.getByText(/Đang chờ điều phối viên xử lý\./)).toBeVisible()
  await logout(page)

  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.goto(`/dpv/thuc-tap/${placementId}?muc=thao-tac`)
  await page.getByRole('button', { name: 'Hủy thực tập theo yêu cầu' }).click()
  await page.getByRole('dialog', { name: /theo yêu cầu/ }).getByRole('button', { name: 'Hủy thực tập' }).click()
  await expect(page.getByText('Đã hủy thực tập theo yêu cầu của sinh viên.')).toBeVisible()
  await expect(page.getByText(/Lý do: Nhận học bổng trao đổi \(kiểm thử\)\./).first()).toBeVisible()
})

test('M14 · FR-74 the Lecturer filters and sorts L-02 by class, status and overdue', async ({ page }) => {
  await login(page, 'gv.le.hoangphuc@sims.example.edu', '/gv')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Sinh viên hướng dẫn' }).click()
  const table = page.getByRole('table', { name: 'Sinh viên hướng dẫn' })
  await expect(table.getByRole('link', { name: 'Trần Thị Bảo Ngọc', exact: true })).toBeVisible()
  await page.getByLabel('Lớp').selectOption('MT22KH03')
  await expect(page).toHaveURL(/lop=MT22KH03/)
  await expect(table.getByRole('link', { name: 'Trần Thị Bảo Ngọc', exact: true })).toBeVisible()
  await page.getByLabel('Sắp xếp').selectOption('lop')
  await expect(page).toHaveURL(/sx=lop/)
  await page.getByLabel('Mốc công việc').selectOption('1')
  await expect(page).toHaveURL(/qua-han=1/)
  await expect(page.getByText(/^0 thực tập$/).or(table.getByText('Quá hạn').first())).toBeVisible()
  await a11y(page)
})
