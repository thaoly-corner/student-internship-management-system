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
  await reach(page, '/sv', 'S-06', /\/sv\/thuc-tap$/, [(p) => nav(p).getByRole('link', { name: 'Kỳ thực tập của tôi' })], audit)
  await reach(page, '/sv', 'S-07', /\/sv\/bao-cao$/, [(p) => nav(p).getByRole('link', { name: 'Báo cáo tiến độ' })], audit)
  await reach(page, '/sv', 'X-05', /\/thuc-tap\/\d+\/bao-cao\/\d+$/, [(p) => nav(p).getByRole('link', { name: 'Báo cáo tiến độ' }),
    (p) => p.locator('main a[href^="/thuc-tap/"][href*="/bao-cao/"]')], audit)
  await reach(page, '/sv', 'S-08', /\/sv\/tai-lieu$/, [(p) => nav(p).getByRole('link', { name: 'Báo cáo cuối kỳ' })], audit)
  await reach(page, '/sv', 'X-03', /\/thuc-tap\/\d+\/truy-vet$/, [(p) => nav(p).getByRole('link', { name: 'Truy vết quá trình' })], audit)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await signIn(page, 'dn.phan.quochuy@sims.example.edu', '/dn')
  await reach(page, '/dn', 'C-02', /\/dn\/tin$/, [(p) => nav(p).getByRole('link', { name: 'Tin thực tập của tôi' })], audit)
  await reach(page, '/dn', 'C-03', /\/dn\/tin\/moi$/, [(p) => p.getByRole('main').getByRole('link', { name: 'Tạo tin thực tập' })], audit)
  await reach(page, '/dn', 'C-04', /\/dn\/sinh-vien$/, [(p) => nav(p).getByRole('link', { name: 'Sinh viên thực tập' })], audit)
  await reach(page, '/dn', 'C-05', /\/dn\/thuc-tap\/\d+\/danh-gia$/, [(p) => nav(p).getByRole('link', { name: 'Sinh viên thực tập' }),
    (p) => p.getByRole('table').getByRole('link', { name: /^Đánh giá / })], audit)
  await reach(page, '/dn', 'X-03 (DN)', /\/thuc-tap\/\d+\/truy-vet$/, [(p) => nav(p).getByRole('link', { name: 'Sinh viên thực tập' }),
    (p) => p.getByRole('table').getByRole('link', { name: /^Xem truy vết / })], audit)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await signIn(page, 'gv.tran.quocbao@sims.example.edu', '/gv')
  const students = (p) => nav(p).getByRole('link', { name: 'Sinh viên hướng dẫn' })
  await reach(page, '/gv', 'L-02', /\/gv\/sinh-vien$/, [students], audit)
  await reach(page, '/gv', 'X-04', /\/sinh-vien\/\d+$/, [students, (p) => p.getByRole('table').getByRole('link', { name: 'Phan Minh Châu' })], audit)
  await reach(page, '/gv', 'L-04', /\/gv\/thuc-tap\/\d+\/danh-gia$/, [students, (p) => p.getByRole('link', { name: 'Đánh giá Phan Minh Châu' })], audit)
  await reach(page, '/gv', 'X-05 (GV)', /\/thuc-tap\/\d+\/bao-cao\/\d+$/, [students,
    (p) => p.getByRole('link', { name: 'Báo cáo tiến độ của Phan Minh Châu' }), (p) => p.locator('main a[href^="/thuc-tap/"][href*="/bao-cao/"]')], audit)
  await reach(page, '/gv', 'X-03 (GV)', /\/thuc-tap\/\d+\/truy-vet$/, [students, (p) => p.getByRole('link', { name: 'Xem truy vết Phan Minh Châu' })], audit)
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await signIn(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await reach(page, '/dpv', 'K-02', /\/dpv\/tin(\?.*)?$/, [(p) => nav(p).getByRole('link', { name: /^Duyệt tin thực tập/ })], audit)
  await reach(page, '/dpv', 'K-02 quyết định', /\/dpv\/tin\/\d+$/, [(p) => nav(p).getByRole('link', { name: /^Duyệt tin thực tập/ }),
    (p) => p.locator('main a[href^="/dpv/tin/"]')], audit)
  await reach(page, '/dpv', 'K-03', /\/dpv\/don(\?.*)?$/, [(p) => nav(p).getByRole('link', { name: /^Đơn ứng tuyển/ })], audit)
  await reach(page, '/dpv', 'K-04', /\/dpv\/don\/\d+$/, [(p) => nav(p).getByRole('link', { name: /^Đơn ứng tuyển/ }),
    (p) => p.locator('main a[href^="/dpv/don/"]')], audit)
  await reach(page, '/dpv', 'K-05', /\/dpv\/thuc-tap(\?.*)?$/, [(p) => nav(p).getByRole('link', { name: 'Danh sách thực tập' })], audit)
  await reach(page, '/dpv', 'K-06', /\/dpv\/thuc-tap\/\d+$/, [(p) => nav(p).getByRole('link', { name: 'Danh sách thực tập' }),
    (p) => p.getByRole('table').getByRole('link', { name: 'Phan Minh Châu' })], audit)
  await reach(page, '/dpv', 'X-03 (ĐPV)', /\/thuc-tap\/\d+\/truy-vet$/, [(p) => nav(p).getByRole('link', { name: 'Danh sách thực tập' }),
    (p) => p.getByRole('table').getByRole('link', { name: 'Phan Minh Châu' }), (p) => p.getByRole('main').getByRole('link', { name: 'Xem truy vết' })], audit)
  await reach(page, '/dpv', 'K-08', /\/dpv\/ky$/, [(p) => nav(p).getByRole('link', { name: 'Kỳ thực tập' })], audit)

  await info.attach('nfr-12-clicks.json', { body: JSON.stringify(audit, null, 2), contentType: 'application/json' })
  console.log(`[${info.project.name}] NFR-12: ${audit.length} đường đi, nhiều nhất ${Math.max(...audit.map((a) => a.clicks))} lần bấm`)
})
