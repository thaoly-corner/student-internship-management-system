import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

const password = process.env.SIMS_SEED_PASSWORD
async function login(page, email) {
  await page.request.get('/api/v1/auth/csrf')
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  expect((await page.request.post('/api/v1/auth/login', { headers: { 'X-XSRF-TOKEN': token }, data: { email, password } })).status()).toBe(200)
}
async function logout(page) {
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  await page.request.post('/api/v1/auth/logout', { headers: { 'X-XSRF-TOKEN': token } })
}

test('sinh viên nộp lại; giảng viên và điều phối viên tải bản hiện tại', async ({ page }, info) => {
  await login(page, 'sv.2212345@sims.example.edu')
  const placements = await (await page.request.get('/api/v1/placements?size=20')).json()
  const placement = placements.items.find((p) => ['APPROVED', 'IN_PROGRESS'].includes(p.status))
  await page.goto('/sv/tai-lieu')
  const section = page.getByRole('region', { name: 'Báo cáo cuối kỳ', exact: true })
  const input = section.locator('[data-file-input="bao-cao-cuoi-ky-tep"]')
  for (const version of [1, 2]) {
    const name = `bao-cao-${info.project.name}-${version}.pdf`
    await input.setInputFiles({ name, mimeType: 'application/pdf', buffer: Buffer.from(`%PDF-1.7\n${version}`) })
    const resubmit = section.getByRole('button', { name: 'Nộp lại báo cáo' })
    if (await resubmit.isVisible()) {
      await resubmit.click()
      await page.getByRole('dialog').getByRole('button', { name: 'Nộp lại' }).click()
    } else await section.getByRole('button', { name: 'Nộp báo cáo', exact: true }).click()
    await expect(section.getByText('Đã nộp báo cáo cuối kỳ.')).toBeVisible()
    await expect(section.getByText(name).first()).toBeVisible()
  }
  const reports = await (await page.request.get(`/api/v1/placements/${placement.id}/final-reports`)).json()
  const [current, old] = reports.items
  expect(current.version).toBe(old.version + 1)
  const accessibility = await new AxeBuilder({ page }).analyze()
  expect(accessibility.violations.filter((v) => ['serious', 'critical'].includes(v.impact))).toEqual([])
  await logout(page)
  for (const email of ['gv.le.hoangphuc@sims.example.edu', 'dpv.pham.thuha@sims.example.edu']) {
    await login(page, email)
    await page.goto(email.startsWith('gv.') ? `/gv/thuc-tap/${placement.id}/bao-cao` : `/dpv/thuc-tap/${placement.id}?muc=tai-lieu`)
    const reportSection = page.getByRole('region', { name: 'Báo cáo cuối kỳ', exact: true })
    const link = reportSection.getByRole('link', { name: 'Tải xuống' })
    await expect(link).toHaveAttribute('href', `/api/v1/files/${current.file.id}`)
    const [download] = await Promise.all([page.waitForEvent('download'), link.click()])
    expect(download.suggestedFilename()).toBe(current.file.name)
    expect((await page.request.get(`/api/v1/files/${current.file.id}`)).status()).toBe(200)
    expect((await page.request.get(`/api/v1/files/${old.file.id}`)).status()).toBe(404)
    await logout(page)
  }
  await login(page, 'gv.nguyen.thimai@sims.example.edu')
  expect((await page.request.get(`/api/v1/files/${current.file.id}`)).status()).toBe(404)
})
