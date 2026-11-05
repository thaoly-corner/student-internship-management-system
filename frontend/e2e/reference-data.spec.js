import { test, expect } from '@playwright/test'

// M03: the seeded reference data through the real stack (browser session cookie + Vite proxy + Spring Boot +
// PostgreSQL). Runs against a database freshly loaded with the `seed` profile.
const PASSWORD = process.env.SIMS_SEED_PASSWORD

async function signIn(page, email) {
  await page.goto('/dang-nhap')
  await page.getByLabel(/Email trường/).fill(email)
  await page.getByLabel(/Mật khẩu/).fill(PASSWORD)
  await page.getByRole('button', { name: 'Đăng nhập' }).click()
  await expect(page).not.toHaveURL(/dang-nhap/)
}

test('FR-78 · a student sees only the Open term; the Coordinator also sees the earlier Closed term', async ({ page }) => {
  await signIn(page, 'sv.2212345@sims.example.edu')
  const studentTerms = await (await page.request.get('/api/v1/terms')).json()
  expect(studentTerms.map((t) => t.status)).toEqual(['OPEN'])

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('status')).toContainText('Bạn đã đăng xuất.')

  await signIn(page, 'dpv.pham.thuha@sims.example.edu')
  const allTerms = await (await page.request.get('/api/v1/terms')).json()
  expect(allTerms.map((t) => t.status)).toEqual(['OPEN', 'CLOSED'])
  expect(allTerms[0].name).toMatch(/^HK[12] \d{4}–\d{4}$/)
})

test('FR-70 · every seeded role can sign in, including a second user of the same company', async ({ page }) => {
  for (const [email, home] of [['dn.vo.thanhtruc@sims.example.edu', '/dn'], ['sv.2212357@sims.example.edu', '/sv']]) {
    await signIn(page, email)
    await expect(page).toHaveURL(home)
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/dang-nhap/)
  }
})
