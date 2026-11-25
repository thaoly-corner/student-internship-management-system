import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M11 against the real stack: Spring Boot + PostgreSQL + local-disk storage (FR-44, FR-45, FR-46, NFR-05, PA-30).
const password = process.env.SIMS_SEED_PASSWORD
const STUDENT = 'sv.2212346@sims.example.edu' // seeded placement (Lê Minh Khang)
const TEN_MB = 10 * 1024 * 1024

async function csrf(page) {
  await page.request.get('/api/v1/auth/csrf')
  return decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value)
}
async function loginApi(page, email) {
  const token = await csrf(page)
  expect((await page.request.post('/api/v1/auth/login', { headers: { 'X-XSRF-TOKEN': token }, data: { email, password } })).status()).toBe(200)
}
async function logoutApi(page) {
  const token = await csrf(page)
  await page.request.post('/api/v1/auth/logout', { headers: { 'X-XSRF-TOKEN': token } })
}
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
function pdf(size) {
  const bytes = Buffer.alloc(size, 0x20)
  bytes.write('%PDF-1.7\n', 0, 'ascii')
  return bytes
}
async function ownPlacementId(page) {
  const list = await (await page.request.get('/api/v1/placements?size=20')).json()
  return list.items.find((p) => ['APPROVED', 'IN_PROGRESS'].includes(p.status)).id
}
async function uploadApi(page, placementId, title, name, buffer, mimeType = 'application/pdf') {
  const token = await csrf(page)
  return page.request.post(`/api/v1/placements/${placementId}/documents`, {
    headers: { 'X-XSRF-TOKEN': token }, multipart: { documentTitle: title, file: { name, mimeType, buffer } },
  })
}

test('M11 · S-08 upload, download, client and server refusals, delete with confirmation', async ({ page }, info) => {
  const title = `Hợp đồng ${info.project.name} ${Date.now()}`
  await login(page, STUDENT, '/sv')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Kỳ thực tập của tôi' }).click()
  await page.getByRole('navigation', { name: 'Nội dung thực tập' }).getByRole('link', { name: 'Tài liệu và báo cáo cuối kỳ' }).click()
  await expect(page).toHaveURL('/sv/tai-lieu')
  await expect(page.getByRole('heading', { level: 2, name: 'Báo cáo cuối kỳ và tài liệu liên quan' })).toBeVisible()
  await expect(page.locator('#tai-lieu-tep-constraint')).toBeVisible()

  // Client check: 10 MB + 1 byte is refused before anything is sent.
  const fileInput = page.locator('[data-file-input="tai-lieu-tep"]')
  await fileInput.setInputFiles({ name: 'qua-lon.pdf', mimeType: 'application/pdf', buffer: pdf(TEN_MB + 1) })
  await expect(page.getByText('Tệp vượt quá 10 MB (hiện 10,0 MB).')).toBeVisible()
  await fileInput.setInputFiles({ name: 'chuong-trinh.exe', mimeType: 'application/octet-stream', buffer: Buffer.from('MZ') })
  await expect(page.getByText('Chỉ chấp nhận tệp PDF hoặc DOCX.')).toBeVisible()

  // Exactly 10 MB through the real servlet and disk.
  await fileInput.setInputFiles({ name: 'hop-dong-10mb.pdf', mimeType: 'application/pdf', buffer: pdf(TEN_MB) })
  await expect(page.getByText('Chỉ chấp nhận tệp PDF hoặc DOCX.')).toHaveCount(0)
  await page.getByLabel(/Tiêu đề/).fill(title)
  await page.getByRole('button', { name: 'Tải lên', exact: true }).click()
  await expect(page.getByText(`Đã tải lên tài liệu “${title}”.`)).toBeVisible({ timeout: 20000 })
  const row = page.getByRole('row', { name: new RegExp(title) })
  await expect(row.getByText('hop-dong-10mb.pdf')).toBeVisible()
  await expect(row.getByText('10,0 MB')).toBeVisible()
  await a11y(page)

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    row.getByRole('link', { name: `Tải xuống ${title}` }).click(),
  ])
  expect(download.suggestedFilename()).toBe('hop-dong-10mb.pdf')

  // Server re-validates even if the client is bypassed: a PNG named .pdf, and 10 MB + 1 byte past Tomcat's limit.
  const placementId = await ownPlacementId(page)
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0])
  const fake = await uploadApi(page, placementId, 'Ảnh đổi đuôi', 'anh.pdf', png)
  expect(fake.status()).toBe(422)
  expect((await fake.json()).fieldErrors[0]).toMatchObject({ field: 'file', code: 'FILE_TYPE' })
  const big = await uploadApi(page, placementId, 'Quá lớn', 'lon.pdf', pdf(TEN_MB + 1))
  expect(big.status()).toBe(422)
  expect((await big.json()).fieldErrors[0]).toMatchObject({ field: 'file', code: 'FILE_TOO_LARGE', message: 'Tệp vượt quá 10 MB.' })

  // Delete: cancel first, then confirm.
  await row.getByRole('button', { name: `Xóa ${title}` }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByText(`Xóa tài liệu “${title}”?`)).toBeVisible()
  await dialog.getByRole('button', { name: 'Hủy bỏ' }).click()
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: `Xóa ${title}` }).click()
  await dialog.getByRole('button', { name: 'Xóa tài liệu' }).click()
  await expect(page.getByText(`Đã xóa tài liệu “${title}”.`)).toBeVisible()
  await expect(page.getByRole('row', { name: new RegExp(title) })).toHaveCount(0)
})

test('M11 · files are scoped: other Student 404, Company 403, Coordinator downloads, persists after re-login', async ({ page }, info) => {
  const title = `Phạm vi ${info.project.name} ${Date.now()}`
  await loginApi(page, STUDENT)
  const placementId = await ownPlacementId(page)
  const created = await uploadApi(page, placementId, title, 'pham-vi.pdf', pdf(4096))
  expect(created.status()).toBe(201)
  const fileId = (await created.json()).file.id
  await logoutApi(page)

  await loginApi(page, 'sv.2212345@sims.example.edu')
  expect((await page.request.get(`/api/v1/files/${fileId}`)).status()).toBe(404)
  expect((await page.request.get(`/api/v1/placements/${placementId}/documents`)).status()).toBe(404)
  await logoutApi(page)
  await loginApi(page, 'dn.nguyen.vantai@sims.example.edu')
  expect((await page.request.get(`/api/v1/files/${fileId}`)).status()).toBe(403)
  await logoutApi(page)
  expect((await page.request.get(`/api/v1/files/${fileId}`)).status()).toBe(401)

  await loginApi(page, 'dpv.pham.thuha@sims.example.edu')
  const staff = await page.request.get(`/api/v1/files/${fileId}`)
  expect(staff.status()).toBe(200)
  expect(staff.headers()['content-type']).toBe('application/pdf')
  expect((await staff.body()).subarray(0, 5).toString()).toBe('%PDF-')
  await logoutApi(page)

  await login(page, STUDENT, '/sv')
  await page.goto('/sv/tai-lieu')
  const row = page.getByRole('row', { name: new RegExp(title) })
  await expect(row).toBeVisible()
  await row.getByRole('button', { name: `Xóa ${title}` }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa tài liệu' }).click()
  await expect(page.getByText(`Đã xóa tài liệu “${title}”.`)).toBeVisible()
})
