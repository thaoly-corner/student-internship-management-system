import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M12 against the real stack (FR-36, FR-37, FR-38, FR-39, FR-76, BR8, PA-29, PA-33). Each run adds its own
// milestone or template item with a unique title, so Chrome and Edge runs do not depend on each other.
const password = process.env.SIMS_SEED_PASSWORD
const STUDENT = 'sv.2212345@sims.example.edu' // seeded placement with Lecturer gv.le.hoangphuc
const LECTURER = 'gv.le.hoangphuc@sims.example.edu'
const NO_LECTURER_STUDENT = 'sv.2212346@sims.example.edu'

async function csrf(page) {
  await page.request.get('/api/v1/auth/csrf')
  return decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value)
}
async function api(page, method, path, data) {
  const token = await csrf(page)
  return page.request.fetch(`/api/v1${path}`, { method, headers: { 'X-XSRF-TOKEN': token }, data })
}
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
const nav = (page, name) => page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name })
const milestone = (page, title) => page.getByRole('listitem').filter({ has: page.getByRole('heading', { level: 3, name: title, exact: true }) })

test('M12 · BR8: without a Lecturer the Student sees the notice and completion is refused by the API', async ({ page }) => {
  await login(page, NO_LECTURER_STUDENT, '/sv')
  await nav(page, 'Kỳ thực tập của tôi').click()
  await expect(page.getByText('Chưa có giảng viên hướng dẫn. Bạn chưa thể đánh dấu hoàn thành mốc công việc hoặc gửi báo cáo tiến độ.')).toBeVisible()
  await page.getByRole('navigation', { name: 'Nội dung thực tập' }).getByRole('link', { name: 'Tiến độ' }).click() // DEC-18: milestones are in Tiến độ
  const buttons = page.getByRole('button', { name: 'Đánh dấu hoàn thành' })
  await expect(buttons.first()).toBeDisabled()
  await a11y(page)

  const placement = (await (await page.request.get('/api/v1/placements?size=20')).json()).items.find((p) => p.status === 'APPROVED')
  const listing = await (await page.request.get(`/api/v1/placements/${placement.id}/milestones`)).json()
  expect(listing.completeBlocked).toBe('LECTURER_REQUIRED')
  const token = await csrf(page)
  const refused = await page.request.post(`/api/v1/milestones/${listing.items[0].id}/complete`, {
    headers: { 'X-XSRF-TOKEN': token }, multipart: { version: String(listing.items[0].version) } })
  expect(refused.status()).toBe(409)
  expect((await refused.json()).code).toBe('LECTURER_REQUIRED')
})

test('M12 · Lecturer adds a milestone (L-03), Student completes it with evidence (S-06), it becomes immutable', async ({ page }, info) => {
  const title = `Mốc E2E ${info.project.name} ${Date.now()}`
  await login(page, LECTURER, '/gv')
  await nav(page, 'Sinh viên hướng dẫn').click()
  await page.getByRole('table').getByRole('link', { name: 'Trần Thị Bảo Ngọc' }).click()
  await page.getByRole('navigation', { name: 'Nội dung hồ sơ thực tập' }).getByRole('link', { name: 'Tiến độ' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Trần Thị Bảo Ngọc' })).toBeVisible()
  await expect(page.getByRole('heading', { level: 2, name: 'Mốc công việc', exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Thêm mốc công việc' }).click()
  const form = page.getByRole('form', { name: 'Thêm mốc công việc' })
  await form.getByLabel(/Tiêu đề/).fill(title)
  await form.getByLabel(/Mô tả/).fill('Kiểm thử đầu-cuối mốc công việc.')
  await form.getByLabel(/^Hạn/).fill('01/02/2027')
  await form.getByRole('button', { name: 'Thêm mốc công việc' }).click()
  await expect(page.getByText('Đã cập nhật mốc công việc.')).toBeVisible()
  await expect(milestone(page, title)).toBeVisible()
  await a11y(page)
  await logout(page)

  await login(page, STUDENT, '/sv')
  await expect(page.getByRole('heading', { name: 'Mốc công việc tiếp theo' })).toBeVisible()
  await nav(page, 'Kỳ thực tập của tôi').click()
  await page.getByRole('navigation', { name: 'Nội dung thực tập' }).getByRole('link', { name: 'Tiến độ' }).click()
  const row = milestone(page, title)
  await expect(row.getByText('01/02/2027')).toBeVisible()
  await row.getByRole('button', { name: 'Đánh dấu hoàn thành' }).click()
  const complete = page.getByRole('form', { name: `Hoàn thành ${title}` })
  await complete.getByLabel(/Minh chứng/).fill('Đã trình bày với người hướng dẫn.')
  await page.locator(`[data-file-input$="-form-tep"]`).setInputFiles({ name: 'minh-chung.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nminh chung') })
  await complete.getByRole('button', { name: 'Lưu hoàn thành' }).click()
  await expect(page.getByText(`Đã đánh dấu hoàn thành “${title}”.`)).toBeVisible()
  await expect(row.getByText('Hoàn thành', { exact: true })).toBeVisible()
  await expect(row.getByText('Đã trình bày với người hướng dẫn.')).toBeVisible()
  await expect(row.getByRole('button')).toHaveCount(0)
  await a11y(page)
  await logout(page)

  // The Lecturer sees the evidence and can no longer edit or remove the completed milestone.
  await login(page, LECTURER, '/gv')
  await page.goto('/gv/sinh-vien')
  await page.getByRole('table').getByRole('link', { name: 'Trần Thị Bảo Ngọc' }).click()
  await page.getByRole('navigation', { name: 'Nội dung hồ sơ thực tập' }).getByRole('link', { name: 'Tiến độ' }).click()
  const done = milestone(page, title)
  await expect(done.getByRole('link', { name: 'Tải xuống minh chứng minh-chung.pdf' })).toBeVisible()
  await expect(done.getByRole('button')).toHaveCount(0)
  const placementId = page.url().match(/thuc-tap\/(\d+)\/bao-cao/)[1] // DEC-18: milestones are in the Tiến độ tab
  const listing = await (await page.request.get(`/api/v1/placements/${placementId}/milestones`)).json()
  const record = listing.items.find((m) => m.title === title)
  expect((await api(page, 'PUT', `/milestones/${record.id}`, { title: 'Đổi', dueDate: '2027-02-02', version: record.version })).status()).toBe(409)
  expect((await api(page, 'DELETE', `/milestones/${record.id}?version=${record.version}`)).status()).toBe(409)
})

test('M12 · K-07 template edits are saved and audited, and do not change existing placements (PA-33)', async ({ page }, info) => {
  const title = `Mẫu E2E ${info.project.name} ${Date.now()}`
  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await nav(page, 'Mẫu mốc công việc').click()
  await expect(page.getByText('Thay đổi áp dụng cho thực tập được duyệt sau thời điểm lưu; không thay đổi mốc của thực tập đã có.')).toBeVisible()
  const placements = (await (await page.request.get('/api/v1/placements?size=50')).json()).items
  const before = await (await page.request.get(`/api/v1/placements/${placements[0].id}/milestones`)).json()

  await page.getByRole('button', { name: 'Thêm mốc' }).click()
  const form = page.getByRole('form', { name: 'Thêm mốc vào mẫu' })
  await form.getByLabel(/Tiêu đề/).fill(title)
  await form.getByLabel(/Hạn \(số ngày/).fill('60')
  await form.getByRole('button', { name: 'Thêm vào mẫu' }).click()
  await expect(page.getByText(`Đã thêm mốc “${title}” vào mẫu.`)).toBeVisible()
  await a11y(page)

  const after = await (await page.request.get(`/api/v1/placements/${placements[0].id}/milestones`)).json()
  expect(after.items.map((m) => m.title)).toEqual(before.items.map((m) => m.title))

  await page.getByRole('button', { name: `Xóa ${title}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa khỏi mẫu' }).click()
  await expect(page.getByText(`Đã xóa mốc “${title}” khỏi mẫu.`)).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(title) })).toHaveCount(0)
})
