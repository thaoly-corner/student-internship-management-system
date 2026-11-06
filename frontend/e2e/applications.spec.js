import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M07 + M08 against the real stack (fresh seed): a Student browses, applies and sees the decision; the Coordinator
// decides in K-04 with the server's checks; BR2, slots-full and X-04 scope come from the seeded scenarios.
// Each browser project uses its own seeded students (2212353–2212356 have no application) so runs do not collide.
const PASSWORD = process.env.SIMS_SEED_PASSWORD
const JAVA = 'Thực tập sinh Phát triển Backend (Java)'
const REACT = 'Thực tập sinh Phát triển Web (React)'
const EXPIRED = 'Thực tập sinh Thiết kế UI/UX'

async function signIn(page, email, home) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(PASSWORD)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(home)
}

async function signOut(page) {
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page).toHaveURL(/dang-nhap/)
}

async function noSeriousA11y(page) {
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.filter((v) => ['critical', 'serious'].includes(v.impact)).map((v) => `${v.id} (${v.nodes.length})`)).toEqual([])
}

const nav = (page) => page.getByRole('navigation', { name: 'Điều hướng chính' })

test('FR-16…FR-30 · a Student applies, the Coordinator approves with a Lecturer, the Student sees the decision', async ({ page }, info) => {
  const [code, name] = info.project.name === 'chrome' ? ['2212353', 'Hoàng Thị Mỹ Duyên'] : ['2212354', 'Trương Gia Bảo']

  // S-01 → S-03 (NFR-12: the posting list is 1 click from home).
  await signIn(page, `sv.${code}@sims.example.edu`, '/sv')
  await expect(page.getByText('Bạn chưa nộp đơn ứng tuyển nào.')).toBeVisible()
  await noSeriousA11y(page)
  await page.getByRole('link', { name: 'Tìm tin thực tập' }).click()
  const list = page.getByRole('table', { name: 'Tin thực tập đang đăng' })
  await expect(list.getByRole('link', { name: JAVA })).toBeVisible()
  await expect(list.getByRole('link', { name: /Hệ thống nhúng/ })).toHaveCount(0) // Closed term: not listed (FR-16)
  await expect(list.getByRole('row', { name: new RegExp(EXPIRED.replace(/[()/]/g, '.')) })).toContainText('Đã hết hạn ứng tuyển') // PA-31
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/s03-${info.project.name}.png`, fullPage: true })

  // FR-17 (S): the work-mode filter narrows the list.
  await page.getByLabel('Hình thức làm việc').selectOption('REMOTE')
  await expect(page).toHaveURL(/hinh-thuc=tu-xa/)
  await expect(list.getByRole('link', { name: REACT })).toBeVisible()
  await expect(list.getByRole('link', { name: JAVA })).toHaveCount(0)
  await page.getByRole('button', { name: 'Xóa bộ lọc' }).first().click()

  // FR-21 (S): the expired posting cannot be applied to, and says why.
  await list.getByRole('link', { name: EXPIRED }).click()
  await expect(page.getByRole('button', { name: 'Ứng tuyển' })).toBeDisabled()
  await expect(page.getByText(/^Đã hết hạn ứng tuyển \(\d{2}\/\d{2}\/\d{4}\)\.$/)).toBeVisible()
  await page.goBack()

  // S-04 apply (FR-18): 2 clicks from home → the button, then the confirmation.
  await list.getByRole('link', { name: JAVA }).click()
  await expect(page.getByRole('heading', { level: 1, name: JAVA })).toBeVisible()
  await noSeriousA11y(page)
  await page.getByRole('button', { name: 'Ứng tuyển' }).click()
  await expect(page.getByRole('dialog')).toContainText('Mỗi tin chỉ ứng tuyển được một lần.')
  await page.screenshot({ path: `test-results/s04-confirm-${info.project.name}.png` })
  await page.getByRole('button', { name: 'Gửi đơn ứng tuyển' }).click()
  await expect(page.getByRole('status')).toContainText('Đã gửi đơn ứng tuyển. Trạng thái: Chờ xét duyệt.')
  await expect(page.getByText(/Bạn đã ứng tuyển tin này ngày/)).toBeVisible() // FR-19: no second button
  await expect(page.getByRole('button', { name: 'Ứng tuyển' })).toHaveCount(0)
  await page.screenshot({ path: `test-results/s04-${info.project.name}.png`, fullPage: true })

  // S-05 (FR-22).
  await nav(page).getByRole('link', { name: 'Đơn ứng tuyển của tôi' }).click()
  const mine = page.getByRole('table', { name: 'Đơn ứng tuyển của tôi' })
  await expect(mine.getByRole('row', { name: new RegExp(JAVA.replace(/[()]/g, '.')) })).toContainText('Chờ xét duyệt')
  await signOut(page)

  // K-01 → K-03 → K-04 (NFR-12: the decision is 2 clicks from home, "Duyệt" the 3rd).
  await signIn(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await expect(nav(page).getByRole('link', { name: /^Đơn ứng tuyển ?, \d+ đơn chờ xét duyệt$/ })).toBeVisible() // badge
  await page.getByRole('link', { name: /^Đơn chờ xét duyệt \d+ đơn chờ xét duyệt$/ }).click()
  await expect(page.getByRole('table', { name: 'Đơn ứng tuyển' })).toBeVisible()
  await page.getByLabel('Sinh viên (họ tên hoặc MSSV)').fill(code)
  await page.getByLabel('Sinh viên (họ tên hoặc MSSV)').press('Enter')
  const row = page.getByRole('table', { name: 'Đơn ứng tuyển' }).getByRole('row', { name: new RegExp(name) })
  await expect(row).toHaveCount(1)
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/k03-${info.project.name}.png`, fullPage: true })
  await row.getByRole('link', { name }).click()

  await expect(page.getByRole('heading', { level: 1, name })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Hồ sơ sinh viên' })).toContainText(code) // embedded X-04 (FR-08)
  await expect(page.getByText(/Sinh viên chưa có thực tập hiệu lực trong kỳ: đạt/)).toBeVisible()
  await page.getByLabel('Giảng viên hướng dẫn').selectOption({ label: 'TS. Lê Hoàng Phúc' })
  await page.getByLabel('Ghi chú quyết định').fill('Hồ sơ phù hợp; đã trao đổi với doanh nghiệp.')
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/k04-${info.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: 'Duyệt', exact: true }).click()
  await page.getByRole('button', { name: 'Duyệt đơn' }).click()
  await expect(page.getByRole('status').filter({ hasText: 'Đã duyệt đơn' }))
    .toContainText(new RegExp(`Đã duyệt đơn của ${name}. Đã tạo thực tập TT-\\d{4}-\\d{4} lúc \\d{2}/\\d{2}/\\d{4} \\d{2}:\\d{2} · ThS. Phạm Thu Hà.`))
  await page.screenshot({ path: `test-results/k04-after-${info.project.name}.png`, fullPage: true })
  await page.getByRole('link', { name: 'Xem đơn vừa xử lý' }).click()
  const outcome = page.getByRole('complementary', { name: 'Quyết định' })
  await expect(outcome).toContainText('Đã duyệt')
  await expect(outcome).toContainText('Giảng viên hướng dẫn: TS. Lê Hoàng Phúc')
  await expect(outcome).toContainText(/TT-\d{4}-\d{4}/)
  await signOut(page)

  // The Student sees the decision with its date and note (FR-22, FR-30).
  await signIn(page, `sv.${code}@sims.example.edu`, '/sv')
  const panel = page.getByRole('region', { name: 'Đơn ứng tuyển' })
  await expect(panel).toContainText('Đã duyệt')
  await nav(page).getByRole('link', { name: 'Đơn ứng tuyển của tôi' }).click()
  await expect(page.getByRole('table', { name: 'Đơn ứng tuyển của tôi' })).toContainText('Hồ sơ phù hợp; đã trao đổi với doanh nghiệp.')
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/s05-${info.project.name}.png`, fullPage: true })
})

test('FR-23 · a Student withdraws a Pending application and cannot apply to that posting again (PA-18)', async ({ page }, info) => {
  const code = info.project.name === 'chrome' ? '2212355' : '2212356'
  await signIn(page, `sv.${code}@sims.example.edu`, '/sv')
  await page.goto('/sv/tin')
  await page.getByRole('table', { name: 'Tin thực tập đang đăng' }).getByRole('link', { name: REACT }).click()
  await page.getByRole('button', { name: 'Ứng tuyển' }).click()
  await page.getByRole('button', { name: 'Gửi đơn ứng tuyển' }).click()
  await expect(page.getByRole('status')).toContainText('Đã gửi đơn ứng tuyển.')

  await nav(page).getByRole('link', { name: 'Đơn ứng tuyển của tôi' }).click()
  await page.getByRole('button', { name: `Rút đơn ${REACT}` }).click()
  await expect(page.getByRole('dialog')).toContainText('Đơn sẽ chuyển sang Đã rút và không thể ứng tuyển lại tin này.')
  await page.getByRole('button', { name: 'Rút đơn', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Trạng thái: Đã rút.')
  const table = page.getByRole('table', { name: 'Đơn ứng tuyển của tôi' })
  await expect(table).toContainText('Đã rút')
  await expect(page.getByRole('button', { name: `Rút đơn ${REACT}` })).toHaveCount(0)

  await table.getByRole('link', { name: REACT }).click()
  await expect(page.getByText(/Bạn đã ứng tuyển tin này ngày/)).toBeVisible()
  await expect(page.getByRole('complementary', { name: 'Ứng tuyển' })).toContainText('Đã rút')
  await expect(page.getByRole('button', { name: 'Ứng tuyển' })).toHaveCount(0)
})

test('FR-27 / FR-28 · K-04 disables “Duyệt” with the server’s refusal; X-04 is scoped to the assigned Lecturer (FR-08)', async ({ page }, info) => {
  await signIn(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  const lookup = async (student) => (await (await page.request.get(`/api/v1/applications?status=PENDING&student=${student}`)).json()).items[0]

  // BR2: Bảo Ngọc already holds a placement at Lá Me and still has a Pending application at Sông Xanh (seed).
  const br2 = await lookup('2212345')
  await page.goto(`/dpv/don/${br2.id}`)
  await expect(page.getByRole('button', { name: 'Duyệt', exact: true })).toBeDisabled()
  await expect(page.getByText(/^Sinh viên đã có thực tập còn hiệu lực trong kỳ HK[12] \d{4}–\d{4} \(TT-\d{4}-\d{4}\)\. Không thể duyệt thêm đơn này\.$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Từ chối…' })).toBeEnabled() // PA-04: rejecting stays possible
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/k04-br2-${info.project.name}.png`, fullPage: true })

  // Slots full: both places of the React posting are taken (seed).
  const full = await lookup('2212348')
  await page.goto(`/dpv/don/${full.id}`)
  await expect(page.getByRole('button', { name: 'Duyệt', exact: true })).toBeDisabled()
  await expect(page.getByText('Tin đã đủ chỗ (2/2). Không thể duyệt thêm đơn.')).toBeVisible()

  // The server refuses the approval too, not only the button (FR-27).
  const refused = await page.request.post(`/api/v1/applications/${br2.id}/approve`, {
    headers: { 'X-XSRF-TOKEN': (await page.context().cookies()).find((c) => c.name === 'XSRF-TOKEN').value },
    data: {},
  })
  expect(refused.status()).toBe(422)
  expect((await refused.json()).code).toBe('ACTIVE_PLACEMENT_IN_TERM')
  await signOut(page)

  // X-04: TS. Lê Hoàng Phúc supervises Bảo Ngọc (seed) but not Hoàng Nam.
  await signIn(page, 'gv.le.hoangphuc@sims.example.edu', '/gv')
  await page.goto(`/sinh-vien/${br2.student.id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Trần Thị Bảo Ngọc' })).toBeVisible()
  await expect(page.getByText('2212345 · MT22KH03 · Khoa học Máy tính')).toBeVisible()
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/x04-${info.project.name}.png`, fullPage: true })
  await page.goto(`/sinh-vien/${full.student.id}`)
  await expect(page.getByRole('heading', { level: 1, name: 'Không có quyền truy cập' })).toBeVisible()
})
