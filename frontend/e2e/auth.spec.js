import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// Seed accounts (backend SeedRunner). The password is read from the environment, never committed.
const PASSWORD = process.env.SIMS_SEED_PASSWORD
const ACCOUNTS = [
  { email: 'sv.2212345@sims.example.edu', home: '/sv', title: 'Trang chủ', name: 'Trần Thị Bảo Ngọc', role: 'Sinh viên' },
  { email: 'dn.nguyen.vantai@sims.example.edu', home: '/dn', title: 'Trang chủ', name: 'Nguyễn Văn Tài', role: 'Doanh nghiệp' },
  { email: 'gv.le.hoangphuc@sims.example.edu', home: '/gv', title: 'Trang chủ', name: 'TS. Lê Hoàng Phúc', role: 'Giảng viên' },
  { email: 'dpv.pham.thuha@sims.example.edu', home: '/dpv', title: 'Tổng quan', name: 'ThS. Phạm Thu Hà', role: 'Điều phối viên' },
]

test.beforeAll(() => {
  if (!PASSWORD) throw new Error('Set SIMS_SEED_PASSWORD to the value used for the seed run.')
})

async function login(page, email, password = PASSWORD) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(password)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
}

async function expectNoSeriousA11yIssues(page) {
  const results = await new AxeBuilder({ page }).analyze()
  const serious = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
  expect(serious.map((v) => `${v.id}: ${v.help}`)).toEqual([])
}

for (const account of ACCOUNTS) {
  test(`FR-01 · ${account.email} lands on its role home`, async ({ page }) => {
    await login(page, account.email)
    await expect(page).toHaveURL(account.home)
    await expect(page.getByRole('heading', { level: 1, name: account.title })).toBeVisible()
    const userBlock = page.getByRole('complementary')
    await expect(userBlock.getByText(account.name, { exact: true })).toBeVisible()
    await expect(userBlock.getByText(account.role, { exact: true })).toBeVisible()
  })
}

test('X-01 · login page is Vietnamese, accessible and validates before sending', async ({ page }, info) => {
  await page.goto('/dang-nhap')
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi')
  await expect(page.getByRole('heading', { level: 1, name: 'Đăng nhập' })).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await page.screenshot({ path: `test-results/x01-${info.project.name}.png` })

  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page.getByRole('alert')).toContainText('Chưa đăng nhập được. Vui lòng sửa 2 lỗi:')
  await expectNoSeriousA11yIssues(page)
  await page.screenshot({ path: `test-results/x01-errors-${info.project.name}.png` })
})

test('FR-01 · wrong password and inactive account get the same generic message', async ({ page }) => {
  await login(page, 'sv.2212345@sims.example.edu', 'sai-mat-khau-123')
  await expect(page.getByRole('alert')).toContainText('Email hoặc mật khẩu không đúng.')
  await expect(page).toHaveURL(/\/dang-nhap/)

  await login(page, 'sv.2112001@sims.example.edu')
  await expect(page.getByRole('alert')).toContainText('Email hoặc mật khẩu không đúng.')
})

test('FR-02 · logout ends the session on the server', async ({ page }) => {
  await login(page, ACCOUNTS[0].email)
  await expect(page).toHaveURL('/sv')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('status')).toContainText('Bạn đã đăng xuất.')

  const me = await page.request.get('/api/v1/auth/me')
  expect(me.status()).toBe(401)

  await page.goto('/sv')
  await expect(page).toHaveURL(/\/dang-nhap\?tiep=%2Fsv/)
})

test('FR-03/FR-04 · another role’s screen shows X-02 and its API is refused by the server', async ({ page }, info) => {
  await login(page, ACCOUNTS[0].email)
  await expect(page).toHaveURL('/sv')
  await page.goto('/dpv')
  await expect(page.getByRole('heading', { level: 1, name: 'Không có quyền truy cập' })).toBeVisible()
  await expectNoSeriousA11yIssues(page)
  await page.screenshot({ path: `test-results/x02-403-${info.project.name}.png` })

  const denied = await page.request.get('/api/v1/postings/counts') // Company and Coordinator only
  expect(denied.status()).toBe(403)
  expect((await denied.json()).title).toBe('Không có quyền truy cập')
})

test('DEC-15 · figures in .num are tabular; letters stay Be Vietnam Pro', async ({ page }) => {
  await page.goto('/dang-nhap')
  const widths = await page.evaluate(async () => {
    const measure = (text, className) => {
      const span = document.createElement('span')
      span.textContent = text
      if (className) span.className = className
      document.body.appendChild(span)
      const width = span.getBoundingClientRect().width
      span.remove()
      return width
    }
    measure('0123456789', 'num') // ask for the figure face so it loads
    await document.fonts.load('400 14px "SIMS Figures"', '0123456789')
    await document.fonts.ready
    return {
      ones: measure('1111', 'num'), zeros: measure('0000', 'num'), eights: measure('8888', 'num'),
      lettersPlain: measure('Ngọc', ''), lettersNum: measure('Ngọc', 'num'),
      figureFaceLoaded: document.fonts.check('400 14px "SIMS Figures"', '0123'),
    }
  })
  expect(widths.figureFaceLoaded).toBe(true)
  expect(widths.ones).toBeCloseTo(widths.zeros, 1)
  expect(widths.eights).toBeCloseTo(widths.zeros, 1)
  expect(widths.lettersNum).toBeCloseTo(widths.lettersPlain, 1) // letters are not taken from the figure face
})

test('X-02 · unknown page inside the shell, and the home shell is accessible', async ({ page }, info) => {
  await login(page, ACCOUNTS[3].email)
  await expect(page).toHaveURL('/dpv')
  await expectNoSeriousA11yIssues(page)
  await page.screenshot({ path: `test-results/home-dpv-${info.project.name}.png` })

  await page.goto('/trang-khong-ton-tai')
  await expect(page.getByRole('heading', { level: 1, name: 'Không tìm thấy trang' })).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Điều hướng chính' })).toBeVisible()
})
