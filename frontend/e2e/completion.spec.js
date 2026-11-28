import { test, expect } from '@playwright/test'

// M17/M18 and the I4 gap items against the real stack. Each browser finishes its own seeded placement whose period
// has ended by date, with a final report and a Submitted Company evaluation but only a Draft Lecturer evaluation
// (SeedData.ATTENTION_STUDENTS), so the run never consumes data another spec needs. Needs a fresh seed.
const password = process.env.SIMS_SEED_PASSWORD
async function login(page, email) {
  await page.request.get('/api/v1/auth/csrf')
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  expect((await page.request.post('/api/v1/auth/login', { headers: { 'X-XSRF-TOKEN': token }, data: { email, password } })).status()).toBe(200)
}
async function logout(page) {
  // Leave the app first, so its background refetches cannot rotate the CSRF token while the next user signs in.
  await page.goto('about:blank')
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  await page.request.post('/api/v1/auth/logout', { headers: { 'X-XSRF-TOKEN': token } })
}
async function ownPlacement(page, email, status) {
  await login(page, email)
  const data = await (await page.request.get('/api/v1/placements?size=20')).json()
  await logout(page)
  return data.items.find((p) => p.status === status)
}
async function setOverride(page, value, reason) {
  await page.getByRole('combobox', { name: 'Quyết định thời hạn' }).selectOption(value)
  await page.getByRole('button', { name: 'Cập nhật quyết định thời hạn' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel(/Lý do/).fill(reason)
  await dialog.getByRole('button', { name: 'Xác nhận' }).click()
  await expect(dialog).toBeHidden()
}

test('FR-59 · quyết định thời hạn có lý do, rồi trả về theo ngày kết thúc dự kiến', async ({ page }) => {
  const running = await ownPlacement(page, 'sv.2212358@sims.example.edu', 'IN_PROGRESS')
  expect(running, 'Chạy với dữ liệu seed mới cho sinh viên 2212358').toBeTruthy()
  await login(page, 'dpv.pham.thuha@sims.example.edu')
  await page.goto(`/dpv/thuc-tap/${running.id}`)
  const panel = page.getByRole('region', { name: 'Tiến trình thực tập' })
  await setOverride(page, 'ENDED', 'Kiểm thử thời gian thực tập')
  await expect(panel.getByText('Thời gian thực tập đã kết thúc')).toBeVisible()
  await expect(panel.getByText('Quyết định thời hạn: Đã kết thúc')).toBeVisible()
  await setOverride(page, 'NONE', 'Trả về theo ngày kết thúc dự kiến')
  await expect(panel.getByText('Thời gian thực tập chưa kết thúc')).toBeVisible()
  // A report, a Draft or a missing evaluation keeps it In progress (FR-60).
  expect((await (await page.request.get(`/api/v1/placements/${running.id}/completion`)).json()).status).toBe('IN_PROGRESS')
})

test('FR-60 · cần chú ý → mở lại và nộp lại (C-01) → giảng viên nộp → hoàn thành, X-03 và S-09', async ({ page }, info) => {
  test.setTimeout(120000)
  const [email, name] = info.project.name === 'chrome'
    ? ['sv.2212352@sims.example.edu', 'Đỗ Quang Huy'] : ['sv.2212355@sims.example.edu', 'Ngô Thanh Tùng']
  const placement = await ownPlacement(page, email, 'IN_PROGRESS')
  expect(placement, `Chạy với dữ liệu seed mới cho ${email}`).toBeTruthy()

  // K-01 → K-05 "Cần chú ý" (FR-65, FR-62): the ended placement lists its missing condition.
  await login(page, 'dpv.pham.thuha@sims.example.edu')
  await page.goto('/dpv')
  await page.getByRole('link', { name: /^Thực tập cần chú ý \d+ thực tập cần chú ý$/ }).click()
  await expect(page.getByRole('link', { name: 'Cần chú ý' })).toHaveAttribute('aria-current', 'page')
  const row = page.getByRole('table', { name: 'Danh sách thực tập' }).getByRole('row').filter({ hasText: name })
  await expect(row).toContainText('Đã hết đợt')
  await expect(row).toContainText('3/4 điều kiện')
  await expect(row).toContainText('Thiếu: đánh giá giảng viên')

  // FR-56: the Coordinator reopens the Company evaluation with a reason, so it is due again for the Company.
  await page.goto(`/dpv/thuc-tap/${placement.id}?muc=thao-tac`)
  const evaluationRow = page.locator('div').filter({ has: page.getByText('Đánh giá của doanh nghiệp', { exact: true }) })
    .filter({ has: page.getByRole('button', { name: 'Mở lại đánh giá' }) }).last()
  await evaluationRow.getByRole('button', { name: 'Mở lại đánh giá' }).click()
  const reopen = page.getByRole('dialog')
  await reopen.getByLabel(/Lý do mở lại/).fill('Doanh nghiệp cần cập nhật điểm')
  await reopen.getByRole('button', { name: 'Mở lại đánh giá' }).click()
  await expect(page.getByText('Đã mở lại đánh giá.')).toBeVisible()
  await logout(page)

  // C-01 "Đánh giá cần nộp" (DEC-07) → C-05: the Company resubmits from its home panel.
  await login(page, 'dn.phan.quochuy@sims.example.edu')
  await page.goto('/dn')
  await page.getByRole('region', { name: 'Đánh giá cần nộp' }).getByRole('link', { name: `Đánh giá ${name}` }).click()
  await expect(page).toHaveURL(new RegExp(`/dn/thuc-tap/${placement.id}/danh-gia$`))
  const companyFields = page.getByLabel('Điểm', { exact: true })
  await expect(companyFields.first()).toBeEnabled()
  for (const field of await companyFields.all()) await field.fill('8')
  await page.getByRole('button', { name: 'Nộp đánh giá', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp đánh giá' }).click()
  await expect(page.getByText('Đã nộp đánh giá.')).toBeVisible()
  await page.goto('/dn')
  await expect(page.getByRole('region', { name: 'Đánh giá cần nộp' }).getByRole('link', { name: `Đánh giá ${name}` })).toHaveCount(0)
  await logout(page)

  // Before Completed the Student sees no scores and the server refuses them (PA-13).
  await login(page, email)
  await page.goto('/sv/thuc-tap')
  await page.goto('/sv/ket-qua') // DEC-16: the result is the Kết quả tab of the dossier
  await expect(page.getByText('Kết quả hiển thị sau khi thực tập hoàn thành.')).toBeVisible()
  expect((await page.request.get(`/api/v1/placements/${placement.id}/result`)).status()).toBe(409)
  await logout(page)

  // L-01 "Đánh giá cần nộp" → L-04: the Draft counts as due (FR-55); submitting completes the placement.
  await login(page, 'gv.nguyen.thimai@sims.example.edu')
  await page.goto('/gv')
  await page.getByRole('region', { name: 'Đánh giá cần nộp' }).getByRole('link', { name: `Đánh giá ${name}` }).click()
  const fields = page.getByLabel('Điểm', { exact: true })
  await expect(fields.first()).toBeVisible()
  for (const field of await fields.all()) await field.fill('8')
  await page.getByRole('button', { name: 'Nộp đánh giá', exact: true }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Nộp đánh giá' }).click()
  await expect(page.getByText('Đã nộp đánh giá.')).toBeVisible()
  expect((await (await page.request.get(`/api/v1/placements/${placement.id}/completion`)).json()).status).toBe('COMPLETED')
  await page.goto('/gv')
  await expect(page.getByRole('region', { name: 'Đánh giá cần nộp' }).getByRole('link', { name: `Đánh giá ${name}` })).toHaveCount(0)
  await logout(page)

  // X-03 for the Coordinator: conditions, timeline and the result summary (FR-62–FR-64).
  // Company mean 8,0 (resubmitted) and Lecturer mean 8,0 → 8,0 (one decimal, PA-05).
  await login(page, 'dpv.pham.thuha@sims.example.edu')
  await page.goto(`/thuc-tap/${placement.id}/truy-vet`)
  await expect(page.getByRole('region', { name: 'Tiến trình thực tập' }).getByText('Giảng viên đã nộp đánh giá')).toBeVisible()
  // DEC-17: the shared address opens K-06, where the chain sits above the tabs and the audited history is folded.
  await expect(page).toHaveURL(new RegExp(`/dpv/thuc-tap/${placement.id}\\?muc=tien-do$`))
  await page.getByText('Lịch sử thao tác', { exact: true }).click() // folded by default
  await expect(page.getByRole('list', { name: 'Lịch sử thao tác' }).getByText('Hoàn thành thực tập')).toBeVisible()
  await expect(page.getByRole('region', { name: 'Tổng hợp kết quả' }).getByRole('row', { name: 'Kết quả tổng hợp 8,0' })).toBeVisible()
  // One chain (FR-64): eight steps, four of them the conditions; staff download the final report there (PA-11).
  const trace = page.getByRole('list', { name: 'Các bước thực tập' })
  await expect(trace.getByRole('listitem')).toHaveCount(8)
  const download = trace.getByRole('link', { name: 'Tải xuống báo cáo cuối kỳ' })
  expect((await page.request.get(await download.getAttribute('href'))).status()).toBe(200)
  await logout(page)

  // The Company gets the limited X-03 without scores (FR-64).
  await login(page, 'dn.phan.quochuy@sims.example.edu')
  await page.goto(`/dn/thuc-tap/${placement.id}`) // Company dossier, Tổng quan
  await expect(page.getByRole('region', { name: 'Tiến trình thực tập' })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Tổng hợp kết quả' })).toHaveCount(0)
  // Limited chain: no application or progress step, and no report file (FR-64, PA-11).
  await expect(page.getByRole('list', { name: 'Các bước thực tập' }).getByRole('listitem')).toHaveCount(6)
  await expect(page.getByRole('link', { name: 'Tải xuống báo cáo cuối kỳ' })).toHaveCount(0)
  await page.goto(`/thuc-tap/${placement.id}/truy-vet`) // the shared address leads to the Company dossier
  await expect(page).toHaveURL(new RegExp(`/dn/thuc-tap/${placement.id}$`))
  expect((await page.request.get(`/api/v1/placements/${placement.id}/result`)).status()).toBe(403)
  await logout(page)

  // S-09: both evaluations with their scores, then the summary (FR-57).
  await login(page, email)
  await page.goto('/sv/ket-qua')
  await expect(page.getByRole('region', { name: 'Đánh giá của doanh nghiệp' }).getByRole('row', { name: /Kiến thức và kỹ năng chuyên môn.*8,0/ })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Đánh giá của giảng viên' }).getByRole('row', { name: /Tiến độ.*8,0/ })).toBeVisible()
  await expect(page.getByRole('row', { name: 'Kết quả tổng hợp 8,0' })).toBeVisible()
})
