import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M13 against the real stack (FR-40 to FR-43, FR-46, FR-76, PA-17). Uses the seeded running placement of
// sv.2212358 (Lecturer gv.tran.quocbao): weeks 1–3 have reports, weeks 1–2 have comments. The week of "today" is
// reported by the first project that runs; the second project then exercises the duplicate-week refusal.
const password = process.env.SIMS_SEED_PASSWORD
const STUDENT = 'sv.2212358@sims.example.edu'
const LECTURER = 'gv.tran.quocbao@sims.example.edu'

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

test('M13 · Student reports this week, the Lecturer comments, the Student sees the comment', async ({ page }, info) => {
  const work = `Tối ưu truy vấn báo cáo (${info.project.name} ${Date.now()})`
  await login(page, STUDENT, '/sv')
  await nav(page, 'Kỳ thực tập của tôi').click()
  await page.getByRole('navigation', { name: 'Nội dung thực tập' }).getByRole('link', { name: 'Tiến độ' }).click()
  await expect(page.getByRole('heading', { level: 2, name: 'Báo cáo tiến độ' })).toBeVisible()
  await expect(page.getByRole('table', { name: 'Báo cáo tiến độ' }).getByText(/\d+ nhận xét/).first()).toBeVisible()
  await a11y(page)

  await page.getByRole('link', { name: 'Viết báo cáo tuần này' }).click()
  const week = page.getByLabel(/Tuần báo cáo/)
  const current = await week.inputValue()
  const alreadyReported = (await week.locator('option:checked').textContent()).includes('đã có báo cáo')
  await page.getByLabel(/Công việc đã làm/).fill(work)
  await page.getByLabel(/Vướng mắc/).fill('Không có.')
  await page.getByLabel(/Kế hoạch tiếp theo/).fill('Đo lại thời gian truy vấn.')
  await page.locator('[data-file-input="bao-cao-tep"]').setInputFiles({ name: 'so-lieu.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.7\nso lieu') })
  await page.getByRole('button', { name: 'Gửi báo cáo' }).click()
  if (alreadyReported) {
    // FR-41: the other browser project already reported this week; the form refuses before sending.
    await expect(page.getByRole('alert')).toContainText('Tuần này đã có báo cáo. Bạn có thể sửa báo cáo đã gửi.')
    await page.getByRole('link', { name: 'Sửa báo cáo đã gửi' }).click()
    await page.getByLabel(/Công việc đã làm/).fill(work)
    await page.getByRole('button', { name: 'Lưu báo cáo' }).click()
    await expect(page.getByText('Đã lưu báo cáo tiến độ.')).toBeVisible()
  } else {
    await expect(page.getByText('Đã gửi báo cáo tiến độ.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Tải xuống so-lieu.pdf' })).toBeVisible()
  }
  await expect(page.getByText(work)).toBeVisible()
  expect(current).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  await a11y(page)
  const reportUrl = page.url()
  await logout(page)

  await login(page, LECTURER, '/gv')
  const panel = page.locator('section', { has: page.getByRole('heading', { name: /Báo cáo chờ nhận xét/ }) })
  await expect(panel.getByRole('link', { name: /Phan Minh Châu · Tuần \d+/ }).first()).toBeVisible()
  await page.goto(new URL(reportUrl).pathname)
  await expect(page.getByText(work)).toBeVisible()
  await expect(page.getByRole('region', { name: 'Tài liệu liên quan' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Báo cáo cuối kỳ' })).toBeVisible()
  const comment = `Đề nghị ghi rõ số liệu trước/sau (${info.project.name})`
  await page.getByLabel(/Nhận xét của giảng viên/).fill(comment)
  await page.getByRole('button', { name: 'Gửi nhận xét' }).click()
  await expect(page.getByText('Đã thêm nhận xét.')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Danh sách nhận xét' }).getByText(comment)).toBeVisible()
  await a11y(page)
  await logout(page)

  await login(page, STUDENT, '/sv')
  await page.goto(new URL(reportUrl).pathname)
  await expect(page.getByRole('list', { name: 'Danh sách nhận xét' }).getByText(comment)).toBeVisible()
  await expect(page.getByLabel(/Nhận xét của giảng viên/)).toHaveCount(0)
})

test('M13 · scope and refusals at the API: other Student 404, Company 403, Student cannot comment, closed week cannot be edited', async ({ page }) => {
  await login(page, STUDENT, '/sv')
  const placement = (await (await page.request.get('/api/v1/placements?size=20')).json()).items[0]
  const list = await (await page.request.get(`/api/v1/placements/${placement.id}/progress-updates`)).json()
  const oldest = list.items[list.items.length - 1]
  expect(oldest.weekNumber).toBe(1)
  expect(oldest.editable).toBe(false)
  await page.request.get('/api/v1/auth/csrf')
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  const detail = await (await page.request.get(`/api/v1/progress-updates/${oldest.id}`)).json()
  const late = await page.request.put(`/api/v1/progress-updates/${oldest.id}`, { headers: { 'X-XSRF-TOKEN': token },
    multipart: { version: String(detail.version), completedWork: 'Sửa muộn', blockers: 'Không', nextSteps: 'Không' } })
  expect(late.status()).toBe(409)
  expect((await late.json()).code).toBe('EDIT_WINDOW_CLOSED')
  const comment = await page.request.post(`/api/v1/progress-updates/${oldest.id}/comments`, { headers: { 'X-XSRF-TOKEN': token }, data: { text: 'x' } })
  expect(comment.status()).toBe(403)
  await logout(page)

  await login(page, 'sv.2212345@sims.example.edu', '/sv')
  expect((await page.request.get(`/api/v1/progress-updates/${oldest.id}`)).status()).toBe(404)
  await logout(page)
  await login(page, 'dn.ly.ngochan@sims.example.edu', '/dn')
  expect((await page.request.get(`/api/v1/progress-updates/${oldest.id}`)).status()).toBe(403)
  await logout(page)

  // The Coordinator reads the reports from K-06 "Tiến độ".
  await login(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.goto(`/dpv/thuc-tap/${placement.id}?muc=tien-do`)
  await page.getByRole('link', { name: /^Tuần 1 · / }).click()
  await expect(page.getByRole('heading', { level: 1, name: /^Báo cáo tuần 1 · / })).toBeVisible()
  await expect(page.getByLabel(/Nhận xét của giảng viên/)).toHaveCount(0)
  await a11y(page)
})
