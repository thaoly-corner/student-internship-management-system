import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M19 sweep against the real stack, per role: every built screen opens with a level-1 heading, has no serious or
// critical axe violation, and is ready (heading shown, no aria-busy region left) within the NFR-06 budget of 2 s.
// Timings are measured on the Vite dev server of the demo machine, so they are an upper bound for a built bundle.
const password = process.env.SIMS_SEED_PASSWORD
const BUDGET_MS = 2000

async function login(page, email) {
  await page.request.get('/api/v1/auth/csrf')
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  expect((await page.request.post('/api/v1/auth/login', { headers: { 'X-XSRF-TOKEN': token }, data: { email, password } })).status()).toBe(200)
}
async function logout(page) {
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  await page.request.post('/api/v1/auth/logout', { headers: { 'X-XSRF-TOKEN': token } })
}
const first = async (page, url) => (await (await page.request.get(url)).json()).items?.[0]

async function visit(page, path, timings) {
  const started = Date.now()
  await page.goto(path)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0)
  const ms = Date.now() - started
  timings.push({ path, ms })
  const axe = await new AxeBuilder({ page }).analyze()
  const serious = axe.violations.filter((v) => ['critical', 'serious'].includes(v.impact)).map((v) => `${v.id} (${v.nodes.length})`)
  expect.soft(serious, `axe on ${path}`).toEqual([])
}

async function sweep(page, email, paths, timings) {
  await login(page, email)
  // One unmeasured load warms the dev server's module cache for this browser context.
  await page.goto(paths[0]); await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const path of paths) await visit(page, path, timings)
  await logout(page)
}

test('M19 · mọi màn hình theo vai trò: tiêu đề, axe và thời gian tải (NFR-06, NFR-07)', async ({ page }, info) => {
  test.setTimeout(240000)
  const timings = []

  await login(page, 'sv.2212358@sims.example.edu')
  const running = await first(page, '/api/v1/placements?size=20')
  const posting = await first(page, '/api/v1/postings?size=1')
  await logout(page)
  await sweep(page, 'sv.2212358@sims.example.edu', ['/sv', '/sv/ho-so', '/sv/tin', `/sv/tin/${posting.id}`, '/sv/don',
    '/sv/thuc-tap', '/sv/bao-cao', '/sv/bao-cao/moi', '/sv/tai-lieu', '/sv/ket-qua', `/thuc-tap/${running.id}/truy-vet`], timings)

  await login(page, 'sv.2212349@sims.example.edu')
  const completed = (await (await page.request.get('/api/v1/placements?size=20')).json()).items.find((p) => p.status === 'COMPLETED')
  await logout(page)
  expect(completed, 'Chạy với dữ liệu seed mới (sv.2212349 đã hoàn thành)').toBeTruthy()
  await sweep(page, 'sv.2212349@sims.example.edu', ['/sv/ket-qua', `/thuc-tap/${completed.id}/truy-vet`], timings)

  await login(page, 'dn.phan.quochuy@sims.example.edu')
  const own = await first(page, '/api/v1/postings?size=1')
  await logout(page)
  await sweep(page, 'dn.phan.quochuy@sims.example.edu', ['/dn', '/dn/tin', '/dn/tin/moi', `/dn/tin/${own.id}`, '/dn/sinh-vien', `/dn/thuc-tap/${completed.id}`,
    `/dn/thuc-tap/${completed.id}/danh-gia`, `/thuc-tap/${completed.id}/truy-vet`], timings)

  await sweep(page, 'gv.nguyen.thimai@sims.example.edu', ['/gv', '/gv/sinh-vien', `/gv/thuc-tap/${completed.id}`, `/gv/thuc-tap/${completed.id}/moc`,
    `/gv/thuc-tap/${completed.id}/bao-cao`, `/gv/thuc-tap/${completed.id}/danh-gia`, `/sinh-vien/${completed.student.id}`,
    `/thuc-tap/${completed.id}/truy-vet`], timings)

  await login(page, 'dpv.pham.thuha@sims.example.edu')
  const pending = await first(page, '/api/v1/postings?size=1')
  const application = await first(page, '/api/v1/applications?size=1')
  await logout(page)
  await sweep(page, 'dpv.pham.thuha@sims.example.edu', ['/dpv', '/dpv/tin', `/dpv/tin/${pending.id}`, '/dpv/don',
    `/dpv/don/${application.id}`, '/dpv/thuc-tap', '/dpv/thuc-tap?nhom=can-chu-y', `/dpv/thuc-tap/${completed.id}`,
    '/dpv/ky', '/dpv/ky/moi', '/dpv/mau-moc', `/thuc-tap/${completed.id}/truy-vet`], timings)

  const sorted = timings.map((t) => t.ms).sort((a, b) => a - b)
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]
  await info.attach('nfr-06-timings.json', { body: JSON.stringify({ p95, timings }, null, 2), contentType: 'application/json' })
  console.log(`[${info.project.name}] NFR-06: ${timings.length} màn hình, p95 = ${p95} ms, chậm nhất = ${sorted.at(-1)} ms`)
  expect(timings.length).toBeGreaterThanOrEqual(35)
  expect(p95, 'NFR-06: 95% số lần tải ≤ 2 s').toBeLessThanOrEqual(BUDGET_MS)
})
