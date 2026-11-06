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

test('FR-78 · a student sees only Open terms; the Coordinator also sees earlier Closed terms', async ({ page }) => {
  await signIn(page, 'sv.2212345@sims.example.edu')
  const studentTerms = await (await page.request.get('/api/v1/terms')).json()
  expect(studentTerms.length).toBeGreaterThan(0)
  expect(studentTerms.every((t) => t.status === 'OPEN')).toBe(true)

  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('status')).toContainText('Bạn đã đăng xuất.')

  await signIn(page, 'dpv.pham.thuha@sims.example.edu')
  const allTerms = await (await page.request.get('/api/v1/terms')).json()
  // K-08 tests can create additional terms before the second browser runs. Verify the actual scope rule,
  // rather than assuming that the database still has exactly the original two seed records.
  expect(allTerms.some((t) => t.status === 'CLOSED' && /^HK[12] \d{4}–\d{4}$/.test(t.name))).toBe(true)
  expect(allTerms.filter((t) => t.status === 'OPEN').map((t) => t.id).sort((a, b) => a - b))
    .toEqual(studentTerms.map((t) => t.id).sort((a, b) => a - b))
})

test('FR-70 · every seeded role can sign in, including a second user of the same company', async ({ page }) => {
  for (const [email, home] of [['dn.vo.thanhtruc@sims.example.edu', '/dn'], ['sv.2212357@sims.example.edu', '/sv']]) {
    await signIn(page, email)
    await expect(page).toHaveURL(home)
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/dang-nhap/)
  }
})
