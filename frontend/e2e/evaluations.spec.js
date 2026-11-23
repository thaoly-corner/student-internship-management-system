import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const password = process.env.SIMS_SEED_PASSWORD
async function csrf(page) {
  await page.request.get('/api/v1/auth/csrf')
  return decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
}
async function login(page, email) {
  const result = await page.request.post('/api/v1/auth/login', { headers: { 'X-XSRF-TOKEN': await csrf(page) }, data: { email, password } })
  expect(result.status()).toBe(200)
}
async function logout(page) {
  await page.request.post('/api/v1/auth/logout', { headers: { 'X-XSRF-TOKEN': await csrf(page) } })
}
async function reopenIfSubmitted(page, id, type) {
  const evaluation = await (await page.request.get(`/api/v1/placements/${id}/evaluations/${type}`)).json()
  if (evaluation.status === 'SUBMITTED') {
    const result = await page.request.post(`/api/v1/placements/${id}/evaluations/${type}/reopen`, {
      headers: { 'X-XSRF-TOKEN': await csrf(page) }, data: { version: evaluation.version, reason: 'Chuẩn bị kiểm thử' },
    })
    expect(result.status()).toBe(200)
  }
}
async function completeForm(page, url) {
  await page.goto(url)
  const fields = page.getByLabel('Điểm', { exact: true })
  await expect(fields.first()).toBeVisible()
  for (const field of await fields.all()) await field.fill('8,5')
  await page.getByRole('button', { name: 'Nộp đánh giá', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp đánh giá' }).click()
  await expect(page.getByText('Đã nộp đánh giá.')).toBeVisible()
  await expect(fields.first()).toBeDisabled()
  const axe = await new AxeBuilder({ page }).analyze()
  expect(axe.violations.filter((v) => ['serious', 'critical'].includes(v.impact)).map((v) => v.id)).toEqual([])
}

test('Doanh nghiệp và giảng viên nộp; điều phối viên mở lại; tài khoản ngoài phạm vi bị từ chối', async ({ page }) => {
  await login(page, 'sv.2212345@sims.example.edu')
  const placements = await (await page.request.get('/api/v1/placements?size=20')).json()
  const id = placements.items.find((p) => p.lecturer?.name === 'TS. Lê Hoàng Phúc').id
  await logout(page)
  await login(page, 'dpv.pham.thuha@sims.example.edu')
  await reopenIfSubmitted(page, id, 'COMPANY')
  await reopenIfSubmitted(page, id, 'LECTURER')
  await logout(page)
  await login(page, 'dn.nguyen.vantai@sims.example.edu')
  await completeForm(page, `/dn/thuc-tap/${id}/danh-gia`)
  await logout(page)
  await login(page, 'gv.le.hoangphuc@sims.example.edu')
  await completeForm(page, `/gv/thuc-tap/${id}/danh-gia`)
  await logout(page)
  await login(page, 'gv.nguyen.thimai@sims.example.edu')
  expect((await page.request.get(`/api/v1/placements/${id}/evaluations/LECTURER`)).status()).toBe(404)
  await logout(page)
  await login(page, 'dn.phan.quochuy@sims.example.edu')
  expect((await page.request.get(`/api/v1/placements/${id}/evaluations/COMPANY`)).status()).toBe(404)
  await logout(page)
  await login(page, 'dpv.pham.thuha@sims.example.edu')
  await page.goto(`/dpv/thuc-tap/${id}?muc=thao-tac`)
  const row = page.locator('div').filter({ has: page.getByText('Đánh giá của doanh nghiệp', { exact: true }) }).filter({ has: page.getByRole('button', { name: 'Mở lại đánh giá' }) }).last()
  await row.getByRole('button', { name: 'Mở lại đánh giá' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/Lý do mở lại/).fill('Cần bổ sung đánh giá')
  await dialog.getByRole('button', { name: 'Mở lại đánh giá' }).click()
  await expect(page.getByText('Đã mở lại đánh giá.')).toBeVisible()
})
