import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M06 against the real stack: home counts match the lists they open, and NFR-12 (every built Must function within
// 3 clicks of the role's home). Clicks are counted explicitly in each path.
const PASSWORD = process.env.SIMS_SEED_PASSWORD

async function signIn(page, email, home) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(PASSWORD)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).toHaveURL(home)
}

async function noSeriousA11y(page) {
  const results = await new AxeBuilder({ page }).analyze()
  expect(results.violations.filter((v) => ['critical', 'serious'].includes(v.impact)).map((v) => `${v.id} (${v.nodes.length})`)).toEqual([])
}

async function rowsIn(page, tableName) {
  const table = page.getByRole('table', { name: tableName })
  await expect(table).toBeVisible()
  await expect(table).not.toHaveAttribute('aria-busy', 'true') // skeleton rows are not data rows
  await expect(table.getByRole('row').nth(1)).toBeVisible()
  const empty = await table.getByText(/Không có tin nào/).count()
  return empty ? 0 : (await table.getByRole('row').count()) - 1
}

test('C-01 · each status count equals the rows of the list it opens; NFR-12 paths for the Company', async ({ page }, info) => {
  await signIn(page, 'dn.nguyen.vantai@sims.example.edu', '/dn')
  await expect(page.getByRole('heading', { level: 1, name: 'Trang chủ' })).toBeVisible()
  await expect(page.getByText('Công ty TNHH Công nghệ Lá Me', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: /^Đã đăng \d+ tin$/ })).toBeVisible()
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/c01-${info.project.name}.png`, fullPage: true })

  for (const label of ['Chờ duyệt', 'Đã đăng', 'Bị từ chối']) {
    await page.goto('/dn')
    const cell = page.getByRole('link', { name: new RegExp(`^${label} \\d+ tin$`) })
    const shown = Number((await cell.innerText()).match(/(\d+)/)[1])
    await cell.click() // 1 click
    expect(await rowsIn(page, 'Tin thực tập của doanh nghiệp')).toBe(shown)
  }

  // NFR-12: create a posting in 1 click; edit a Pending posting in 2.
  await page.goto('/dn')
  await page.getByRole('link', { name: 'Tạo tin thực tập' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tạo tin thực tập' })).toBeVisible()
  await page.goto('/dn')
  await page.getByRole('navigation', { name: 'Điều hướng chính' }).getByRole('link', { name: 'Tin thực tập của tôi' }).click()
  await page.getByRole('link', { name: /^Sửa tin / }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sửa tin thực tập' })).toBeVisible()
})

test('K-01 · the Pending count equals the K-02 queue; a decision is 2 clicks away (NFR-12)', async ({ page }, info) => {
  await signIn(page, 'dpv.pham.thuha@sims.example.edu', '/dpv')
  await expect(page.getByRole('heading', { level: 1, name: 'Tổng quan' })).toBeVisible()
  const openTerms = await (await page.request.get('/api/v1/terms?status=OPEN')).json()
  const termSummary = page.getByText(/^Kỳ đang mở:/)
  for (const term of openTerms) await expect(termSummary).toContainText(term.name)
  await noSeriousA11y(page)
  await page.screenshot({ path: `test-results/k01-${info.project.name}.png`, fullPage: true })

  const cell = page.getByRole('link', { name: /^Tin chờ duyệt \d+ tin chờ duyệt$/ })
  const shown = Number((await cell.innerText()).match(/(\d+)/)[1])
  await cell.click() // 1 click → K-02 queue
  expect(await rowsIn(page, 'Tin thực tập cần duyệt')).toBe(shown)

  await page.goto('/dpv')
  const oldest = page.getByRole('region', { name: 'Tin chờ duyệt lâu nhất' }).getByRole('listitem').first().getByRole('link')
  await oldest.click() // 1 click → the decision page, with "Duyệt và đăng" ready (the 2nd click)
  await expect(page.getByRole('button', { name: 'Duyệt và đăng' })).toBeEnabled()
})

test('S-01 and L-01 · the I1 landing pages; the student profile is 1 click away (NFR-12)', async ({ page }) => {
  await signIn(page, 'sv.2212348@sims.example.edu', '/sv')
  await noSeriousA11y(page)
  await page.getByRole('region', { name: 'Lối tắt' }).getByRole('link', { name: 'Hồ sơ của tôi' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Hồ sơ của tôi' })).toBeVisible()
  await page.getByRole('button', { name: 'Đăng xuất' }).click()

  await signIn(page, 'gv.nguyen.thimai@sims.example.edu', '/gv')
  await expect(page.getByRole('heading', { level: 1, name: 'Trang chủ' })).toBeVisible()
  await noSeriousA11y(page)
})
