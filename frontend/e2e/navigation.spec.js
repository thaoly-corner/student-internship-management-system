import { test, expect } from '@playwright/test'

// M19 · NFR-12: every Must screen is reachable within 3 clicks of the role's home page, by real clicks on the
// sidebar and in-page links. Each path starts again from home and counts its clicks. Needs a fresh seed.
const password = process.env.SIMS_SEED_PASSWORD
const MAX_CLICKS = 3

async function signIn(page, email, home) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(home)
}
const nav = (page) => page.getByRole('navigation', { name: 'Điều hướng chính' })

/** Walks one path from home: each step is a function returning the locator to click. */
async function reach(page, home, screen, url, steps, audit) {
  await page.goto(home)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  for (const step of steps) await step(page).first().click()
  await expect(page, `${screen} at ${url}`).toHaveURL(url)
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  audit.push({ screen, clicks: steps.length })
  expect(steps.length, `${screen} needs ${steps.length} clicks`).toBeLessThanOrEqual(MAX_CLICKS)
}

test('NFR-12 · mọi màn hình Must trong tối đa 3 lần bấm từ trang chủ', async ({ page }, info) => {
  test.setTimeout(180000)
  const audit = []

  await signIn(page, 'sv.2212358@sims.example.edu', '/sv')
  await reach(page, '/sv', 'S-02', /\/sv\/ho-so$/, [(p) => nav(p).getByRole('link', { name: 'Hồ sơ của tôi' })], audit)
  await reach(page, '/sv', 'S-03', /\/sv\/tin$/, [(p) => nav(p).getByRole('link', { name: 'Tin thực tập', exact: true })], audit)
  await reach(page, '/sv', 'S-04', /\/sv\/tin\/\d+$/, [(p) => nav(p).getByRole('link', { name: 'Tin thực tập', exact: true }),
    (p) => p.locator('main a[href^="/sv/tin/"]')], audit)
  await reach(page, '/sv', 'S-05', /\/sv\/don$/, [(p) => nav(p).getByRole('link', { name: 'Đơn ứng tuyển của tôi' })], audit)
  const dossier = (p) => nav(p).getByRole('link', { name: 'Kỳ thực tập của tôi' })
  const tab = (name) => (p) => p.getByRole('navigation', { name: 'Nội dung thực tập' }).getByRole('link', { name, exact: true })
  // X-03 is the "Tiến trình thực tập" panel of each Tổng quan (DEC-17), so reaching Tổng quan reaches it.
  await reach(page, '/sv', 'S-06 + X-03', /\/sv\/thuc-tap$/, [dossier], audit)
  await reach(page, '/sv', 'S-07 + mốc', /\/sv\/bao-cao$/, [dossier, tab('Tiến độ')], audit)
  await reach(page, '/sv', 'X-05', /\/thuc-tap\/\d+\/bao-cao\/\d+$/, [dossier, tab('Tiến độ'),
    (p) => p.locator('main a[href^="/thuc-tap/"][href*="/bao-cao/"]')], audit)
  await reach(page, '/sv', 'S-08', /\/sv\/tai-lieu$/, [dossier, tab('Tài liệu và báo cáo cuối kỳ')], audit)
  await reach(page, '/sv', 'S-09', /\/sv\/ket-qua$/, [dossier, tab('Kết quả')], audit)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await signIn(page, 'dn.phan.quochuy@sims.example.edu', '/dn')
  await reach(page, '/dn', 'C-02', /\/dn\/tin$/, [(p) => nav(p).getByRole('link', { name: 'Tin thực tập của tôi' })], audit)
  await reach(page, '/dn', 'C-03', /\/dn\/tin\/moi$/, [(p) => p.getByRole('main').getByRole('link', { name: 'Tạo tin thực tập' })], audit)
  await reach(page, '/dn', 'C-04', /\/dn\/sinh-vien$/, [(p) => nav(p).getByRole('link', { name: 'Sinh viên thực tập' })], audit)
  const interns = (p) => nav(p).getByRole('link', { name: 'Sinh viên thực tập' })
  const row = (p) => p.getByRole('table').getByRole('link', { name: 'Phạm Ngọc Ánh' })
  const dnTab = (name) => (p) => p.getByRole('navigation', { name: 'Nội dung hồ sơ thực tập' }).getByRole('link', { name, exact: true })
  await reach(page, '/dn', 'C-04 hồ sơ + X-03', /\/dn\/thuc-tap\/\d+$/, [interns, row], audit)
  await reach(page, '/dn', 'C-05', /\/dn\/thuc-tap\/\d+\/danh-gia$/, [interns, row, dnTab('Đánh giá')], audit)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await signIn(page, 'gv.tran.quocbao@sims.example.edu', '/gv')
  const students = (p) => nav(p).getByRole('link', { name: 'Sinh viên hướng dẫn' })
  await reach(page, '/gv', 'L-02', /\/gv\/sinh-vien$/, [students], audit)
  const chau = (p) => p.getByRole('table').getByRole('link', { name: 'Phan Minh Châu' })
  const gvTab = (name) => (p) => p.getByRole('navigation', { name: 'Nội dung hồ sơ thực tập' }).getByRole('link', { name, exact: true })
  await reach(page, '/gv', 'X-04 + X-03 (Tổng quan)', /\/gv\/thuc-tap\/\d+$/, [students, chau], audit)
  // DEC-18: L-03 and the weekly reports share the Tiến độ tab.
  await reach(page, '/gv', 'L-03 + báo cáo', /\/gv\/thuc-tap\/\d+\/bao-cao$/, [students, chau, gvTab('Tiến độ')], audit)
  await reach(page, '/gv', 'L-04', /\/gv\/thuc-tap\/\d+\/danh-gia$/, [students, chau, gvTab('Đánh giá')], audit)
  await reach(page, '/gv', 'X-05 (GV)', /\/thuc-tap\/\d+\/bao-cao\/\d+$/, [students,
    (p) => p.getByRole('link', { name: /báo cáo chờ nhận xét của Phan Minh Châu$/ })], audit)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await signIn(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await reach(page, '/dpv', 'K-02', /\/dpv\/tin(\?.*)?$/, [(p) => nav(p).getByRole('link', { name: /^Duyệt tin thực tập/ })], audit)
  await reach(page, '/dpv', 'K-02 quyết định', /\/dpv\/tin\/\d+$/, [(p) => nav(p).getByRole('link', { name: /^Duyệt tin thực tập/ }),
    (p) => p.locator('main a[href^="/dpv/tin/"]')], audit)
  await reach(page, '/dpv', 'K-03', /\/dpv\/don(\?.*)?$/, [(p) => nav(p).getByRole('link', { name: /^Đơn ứng tuyển/ })], audit)
  await reach(page, '/dpv', 'K-04', /\/dpv\/don\/\d+$/, [(p) => nav(p).getByRole('link', { name: /^Đơn ứng tuyển/ }),
    (p) => p.locator('main a[href^="/dpv/don/"]')], audit)
  await reach(page, '/dpv', 'K-05', /\/dpv\/thuc-tap(\?.*)?$/, [(p) => nav(p).getByRole('link', { name: 'Danh sách thực tập' })], audit)
  await reach(page, '/dpv', 'K-06 + X-03', /\/dpv\/thuc-tap\/\d+(\?.*)?$/, [(p) => nav(p).getByRole('link', { name: 'Danh sách thực tập' }),
    (p) => p.getByRole('table').getByRole('link', { name: 'Phan Minh Châu' })], audit)
  await reach(page, '/dpv', 'K-08', /\/dpv\/ky$/, [(p) => nav(p).getByRole('link', { name: 'Kỳ thực tập' })], audit)

  await info.attach('nfr-12-clicks.json', { body: JSON.stringify(audit, null, 2), contentType: 'application/json' })
  console.log(`[${info.project.name}] NFR-12: ${audit.length} đường đi, nhiều nhất ${Math.max(...audit.map((a) => a.clicks))} lần bấm`)
})

async function apiLogin(page, email) {
  await page.request.get('/api/v1/auth/csrf')
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  expect((await page.request.post('/api/v1/auth/login', { headers: { 'X-XSRF-TOKEN': token }, data: { email, password } })).status()).toBe(200)
}
async function apiLogout(page) {
  const token = decodeURIComponent((await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value)
  await page.request.post('/api/v1/auth/logout', { headers: { 'X-XSRF-TOKEN': token } })
}

test('FR-04 · bản ghi ngoài phạm vi hiện X-02; C-04 và L-02 có cột điều kiện hoàn tất (FR-62)', async ({ page }) => {
  await apiLogin(page, 'dpv.pham.thuha@sims.example.edu')
  const all = (await (await page.request.get('/api/v1/placements?size=50')).json()).items
  await apiLogout(page)
  const byStudent = (code) => all.find((p) => p.student.studentCode === code)
  const completed = byStudent('2212349') // Sông Xanh, TS. Nguyễn Thị Mai
  const running = byStudent('2212358') // Mây Trắng, ThS. Trần Quốc Bảo

  // Another student's trace, a Lecturer's non-assigned evaluation, another company's trace: X-02, no data.
  for (const [email, path] of [
    ['sv.2212358@sims.example.edu', `/thuc-tap/${completed.id}/truy-vet`],
    ['gv.tran.quocbao@sims.example.edu', `/gv/thuc-tap/${completed.id}/danh-gia`],
    ['dn.nguyen.vantai@sims.example.edu', `/thuc-tap/${running.id}/truy-vet`],
  ]) {
    await apiLogin(page, email)
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1, name: 'Không tìm thấy trang' }), `${email} → ${path}`).toBeVisible()
    await expect(page.getByRole('list', { name: 'Các bước thực tập' })).toHaveCount(0)
    await apiLogout(page)
  }

  // C-04 and L-02 rows carry CompletionMini (FR-62).
  await apiLogin(page, 'dn.phan.quochuy@sims.example.edu')
  await page.goto('/dn/sinh-vien')
  await expect(page.getByRole('table', { name: 'Sinh viên thực tập tại công ty' }).getByRole('row').filter({ hasText: 'Phạm Ngọc Ánh' })).toContainText('4/4 điều kiện')
  await apiLogout(page)
  await apiLogin(page, 'gv.tran.quocbao@sims.example.edu')
  await page.goto('/gv/sinh-vien')
  const row = page.getByRole('table', { name: 'Sinh viên hướng dẫn' }).getByRole('row').filter({ hasText: 'Phan Minh Châu' })
  await expect(row).toContainText(/\d\/4 điều kiện/)
  await expect(row).toContainText('Thiếu:')
})
