import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const password = process.env.SIMS_SEED_PASSWORD
async function post(page, path, data) {
  await page.request.get('/api/v1/auth/csrf')
  const token = (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN')?.value
  return page.request.post(`/api/v1${path}`, { headers: { 'X-XSRF-TOKEN': decodeURIComponent(token) }, data })
}
async function apiLogin(page, email) { expect((await post(page, '/auth/login', { email, password })).status()).toBe(200) }
async function login(page, email, home) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click()
  await expect(page).toHaveURL(home)
}
async function a11y(page) {
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.filter((v) => ['critical', 'serious'].includes(v.impact)).map((v) => v.id)).toEqual([])
}
const after = (days) => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10)
const postingBody = (termId, title) => ({ termId, title, description: 'Dữ liệu kiểm tra I2.', requirements: 'React, Java.', slots: 3,
  location: 'TP. Thử Nghiệm', workMode: 'HYBRID', applicationDeadline: after(3), startDate: after(30), endDate: after(90) })
async function createPublished(page, termId, title) {
  await apiLogin(page, 'dn.nguyen.vantai@sims.example.edu')
  const response = await post(page, '/postings', postingBody(termId, title))
  expect(response.status()).toBe(201)
  const p = await response.json()
  await apiLogin(page, 'dpv.pham.thuha@sims.example.edu')
  expect((await post(page, `/postings/${p.id}/publish`, { version: p.version })).status()).toBe(200)
  return p
}

test('M10 · create/edit/close/reopen a term and find its historical postings', async ({ page }, info) => {
  test.setTimeout(90_000)
  const name = `Kỳ M10 ${info.project.name} ${Date.now()}`
  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Kỳ thực tập', exact: true }).click()
  await page.getByRole('link', { name: 'Tạo kỳ thực tập', exact: true }).click()
  await page.getByLabel(/Tên kỳ thực tập/).fill(name)
  for (const [label, date] of [[/^Ngày bắt đầu/, after(30)], [/^Ngày kết thúc/, after(20)], [/^Ngày mở nhận đơn/, after(-1)], [/^Ngày đóng nhận đơn/, after(10)]]) {
    await page.getByLabel(label).fill(date); await page.getByLabel(label).press('Tab')
  }
  await page.getByRole('button', { name: 'Tạo kỳ thực tập', exact: true }).click()
  await expect(page.getByRole('alert')).toContainText('Ngày kết thúc phải sau ngày bắt đầu')
  await a11y(page)
  await page.getByLabel(/^Ngày kết thúc/).fill(after(100)); await page.getByLabel(/^Ngày kết thúc/).press('Tab')
  await page.getByRole('button', { name: 'Tạo kỳ thực tập', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Đã tạo kỳ thực tập.')
  await page.getByRole('link', { name, exact: true }).click()
  const editedName = `${name} sửa`
  await page.getByLabel(/Tên kỳ thực tập/).fill(editedName)
  await page.getByRole('button', { name: 'Lưu kỳ thực tập' }).click()
  await expect(page.getByRole('status')).toContainText('Đã lưu kỳ thực tập.')
  const term = (await (await page.request.get('/api/v1/terms')).json()).find((t) => t.name === editedName)
  const posting = await createPublished(page, term.id, `Tin của ${name}`)
  await apiLogin(page, 'sv.2212350@sims.example.edu')
  const submitted = await post(page, `/postings/${posting.id}/applications`)
  expect(submitted.status()).toBe(201)
  const application = await submitted.json()
  await apiLogin(page, 'dpv.pham.thuha@sims.example.edu')
  await page.goto(`/dpv/tin?trang-thai=tat-ca&ky=${term.id}`)
  await expect(page.getByRole('table', { name: 'Tin thực tập cần duyệt' })).toContainText(posting.title)
  await expect(page.getByLabel('Kỳ thực tập', { exact: true })).toHaveValue(String(term.id))
  await page.goto('/dpv/ky')
  await page.getByRole('button', { name: `Đóng kỳ ${editedName}`, exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('dữ liệu vẫn xem được')
  await a11y(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng kỳ', exact: true }).click()
  await expect(page.getByRole('status')).toContainText(`Đã đóng kỳ ${editedName}.`)
  await a11y(page)
  await page.screenshot({ path: `test-results/m10-terms-${info.project.name}.png`, fullPage: true })

  const pending = await (await page.request.get(`/api/v1/applications/${application.id}`)).json()
  expect(pending.status).toBe('PENDING')
  expect((await post(page, `/applications/${application.id}/approve`, { version: pending.version })).status()).toBe(422)
  await apiLogin(page, 'sv.2212351@sims.example.edu')
  expect((await (await page.request.get('/api/v1/terms')).json()).some((t) => t.id === term.id)).toBe(false)
  const refused = await post(page, `/postings/${posting.id}/applications`)
  expect(refused.status()).toBe(422)
  expect((await refused.json()).code).toBe('TERM_CLOSED_FOR_APPLICATIONS')
  await apiLogin(page, 'dn.nguyen.vantai@sims.example.edu')
  expect((await post(page, '/postings', postingBody(term.id, 'Không được lưu'))).status()).toBe(422)
  await apiLogin(page, 'dpv.pham.thuha@sims.example.edu')
  await page.goto(`/dpv/tin?trang-thai=tat-ca&ky=${term.id}`)
  await expect(page.getByRole('table', { name: 'Tin thực tập cần duyệt' })).toContainText(posting.title)
  await page.goto('/dpv/ky')
  await page.getByRole('button', { name: `Mở kỳ ${editedName}`, exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Mở kỳ', exact: true }).click()
  await expect(page.getByRole('status')).toContainText(`Đã mở kỳ ${editedName}.`)
  expect((await post(page, `/applications/${application.id}/approve`, { version: pending.version })).status()).toBe(200)
})

test('M10 · Company closes a Published posting; existing Pending applications remain decidable', async ({ page }, info) => {
  test.setTimeout(60_000)
  await apiLogin(page, 'dpv.pham.thuha@sims.example.edu')
  const terms = await (await page.request.get('/api/v1/terms')).json()
  const termId = terms.find((t) => t.status === 'OPEN' && t.name.startsWith('HK')).id
  const p = await createPublished(page, termId, `Đóng tin ${info.project.name} ${Date.now()}`)
  await apiLogin(page, 'sv.2212357@sims.example.edu')
  const applied = await post(page, `/postings/${p.id}/applications`)
  expect(applied.status()).toBe(201)
  const application = await applied.json()
  await post(page, '/auth/logout')
  await login(page, 'dn.nguyen.vantai@sims.example.edu', '/dn')
  await page.goto(`/dn/tin/${p.id}`)
  await page.getByRole('button', { name: `Đóng tin ${p.title}`, exact: true }).click()
  await expect(page.getByRole('dialog')).toContainText('Các đơn đã nộp được giữ nguyên')
  await a11y(page)
  await page.getByRole('dialog').getByRole('button', { name: 'Đóng tin', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Đã đóng tin')
  await page.reload()
  await expect(page.getByText('Đã đóng', { exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: `Đóng tin ${p.title}`, exact: true })).toHaveCount(0)
  await a11y(page)
  await page.screenshot({ path: `test-results/m10-closed-posting-${info.project.name}.png`, fullPage: true })
  await apiLogin(page, 'sv.2212356@sims.example.edu')
  const refused = await post(page, `/postings/${p.id}/applications`)
  expect(refused.status()).toBe(422)
  expect((await refused.json()).code).toBe('POSTING_NOT_PUBLISHED')
  await apiLogin(page, 'dpv.pham.thuha@sims.example.edu')
  // The term is still Open: closing the posting stops intake, while decisions on submitted applications remain available (PA-19).
  expect((await post(page, `/applications/${application.id}/approve`, { version: application.version })).status()).toBe(200)
  const placement = (await (await page.request.get(`/api/v1/applications/${application.id}`)).json()).placement
  // Free BR2 again so the second browser uses the same dedicated student without cross-run interference.
  const current = await (await page.request.get(`/api/v1/placements/${placement.id}`)).json()
  expect((await post(page, `/placements/${placement.id}/cancel`, { reason: 'Dọn dữ liệu kiểm tra M10.', version: current.version })).status()).toBe(200)
})
