import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M05 against the real stack: Company submits → Coordinator rejects with a reason → Company edits and resubmits →
// Coordinator publishes → a Student can see it. Each run creates its own uniquely titled posting.
const PASSWORD = process.env.SIMS_SEED_PASSWORD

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

test('FR-09…FR-14 · the posting review workflow across Company, Coordinator and Student', async ({ page }, info) => {
  const title = `Thực tập sinh E2E ${info.project.name} ${Date.now()}`

  // Company creates (C-03) — the form refuses an impossible date order first.
  await signIn(page, 'dn.nguyen.vantai@sims.example.edu', '/dn')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tin thực tập của tôi' }).click()
  await expect(page.getByRole('table', { name: 'Tin thực tập của doanh nghiệp' })).toBeVisible()
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/c02-${info.project.name}.png`, fullPage: true })
  await page.getByRole('link', { name: 'Tạo tin thực tập' }).click()
  await expect(page.getByLabel('Doanh nghiệp')).toHaveValue('Công ty TNHH Công nghệ Lá Me')
  await page.getByLabel(/Kỳ thực tập/).selectOption({ index: 1 })
  await page.getByLabel(/^Vị trí/).fill(title)
  await page.getByLabel(/Mô tả công việc/).fill('Phát triển tính năng mới cho ứng dụng.')
  await page.getByLabel(/Yêu cầu và kỹ năng/).fill('JavaScript')
  await page.getByLabel(/Số chỗ/).fill('2')
  await page.getByLabel(/Địa điểm/).fill('TP. Thử Nghiệm')
  await page.getByLabel(/Hình thức làm việc/).selectOption('REMOTE')
  await page.getByLabel(/Hạn nộp hồ sơ/).fill('20/12/2026')
  await page.getByLabel(/Ngày bắt đầu/).fill('5/1/2027')
  await page.getByLabel(/Ngày kết thúc/).fill('4/1/2027')
  await page.getByLabel(/Ngày kết thúc/).press('Tab')
  await page.getByRole('button', { name: 'Gửi tin để duyệt' }).click()
  await expect(page.getByRole('alert')).toContainText('Ngày kết thúc phải sau ngày bắt đầu thực tập.')
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/c03-errors-${info.project.name}.png`, fullPage: true })
  await page.getByLabel(/Ngày kết thúc/).fill('26/3/2027')
  await page.getByLabel(/Ngày kết thúc/).press('Tab')
  await page.getByRole('button', { name: 'Gửi tin để duyệt' }).click()
  await expect(page.getByRole('status')).toContainText('Đã gửi tin để duyệt. Trạng thái: Chờ duyệt.')
  const postingUrl = page.url()
  await signOut(page)

  // Coordinator rejects with a reason (K-02).
  await signIn(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: /Duyệt tin thực tập/ }).click()
  await page.getByRole('link', { name: title }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/k02-${info.project.name}.png`, fullPage: true })
  await page.getByRole('button', { name: 'Từ chối…' }).click()
  const reject = page.getByRole('dialog')
  await reject.getByLabel(/Lý do từ chối/).fill('Vui lòng ghi rõ người hướng dẫn tại doanh nghiệp.')
  await reject.getByRole('button', { name: 'Từ chối tin' }).click()
  await expect(page.getByRole('status')).toContainText(`Đã từ chối tin “${title}”.`)
  await signOut(page)

  // Company sees the reason, edits, and the posting goes back to Pending (FR-14).
  await signIn(page, 'dn.nguyen.vantai@sims.example.edu', '/dn')
  await page.goto(postingUrl)
  await expect(page.getByText('Vui lòng ghi rõ người hướng dẫn tại doanh nghiệp.')).toBeVisible()
  await page.getByRole('link', { name: 'Sửa tin' }).click()
  await page.getByLabel(/Mô tả công việc/).fill('Phát triển tính năng mới; người hướng dẫn: trưởng nhóm sản phẩm.')
  await page.getByRole('button', { name: 'Lưu và gửi lại để duyệt' }).click()
  await expect(page.getByRole('status')).toContainText('Đã lưu và gửi lại tin để duyệt.')
  await signOut(page)

  // Coordinator publishes it.
  await signIn(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await page.goto('/dpv/tin')
  await page.getByRole('link', { name: title }).click()
  await page.getByRole('button', { name: 'Duyệt và đăng' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Duyệt và đăng' }).click()
  await expect(page.getByRole('status')).toContainText(`Đã duyệt và đăng tin “${title}”.`)
  await signOut(page)

  // A Student can now see it; the server never shows Students a Pending or Rejected posting (FR-13).
  await signIn(page, 'sv.2212346@sims.example.edu', '/sv')
  const visible = await (await page.request.get('/api/v1/postings?size=100')).json()
  expect(visible.items.map((p) => p.title)).toContain(title)
  expect(visible.items.every((p) => p.status === 'PUBLISHED')).toBe(true)
})
