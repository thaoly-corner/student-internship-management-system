import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

// M01: every base component and state, in a real browser at 1366×768. The gallery exists only on the Vite
// dev server (it is excluded from production builds), so this spec runs against `npm run dev`.
test('M01 · component gallery: every state renders, is accessible and keyboard-operable', async ({ page }, info) => {
  await page.goto('/_thu-vien')
  await expect(page.getByRole('heading', { level: 1, name: 'Thư viện thành phần' })).toBeVisible()

  const results = await new AxeBuilder({ page }).analyze()
  const serious = results.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious')
  expect(serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length})`)).toEqual([])

  await page.screenshot({ path: `test-results/gallery-${info.project.name}.png`, fullPage: true })

  // ConfirmDialog: opens modally, requires a reason, Escape closes it and focus returns to the trigger.
  const dialogs = page.getByRole('region', { name: 'Hộp xác nhận' })
  const trigger = dialogs.getByRole('button', { name: 'Hủy thực tập…' })
  await trigger.click()
  const dialog = page.getByRole('dialog', { name: 'Hủy thực tập của Trần Thị Bảo Ngọc?' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'Hủy thực tập', exact: true }).click()
  await expect(dialog.getByText('Vui lòng nhập lý do.')).toBeVisible()
  await page.screenshot({ path: `test-results/gallery-dialog-${info.project.name}.png` })
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(trigger).toBeFocused()

  // The refusal from the server is shown inside the dialog.
  await dialogs.getByRole('button', { name: 'Duyệt (bị từ chối)' }).click()
  const refused = page.getByRole('dialog', { name: 'Duyệt đơn của Lê Minh Khang?' })
  await refused.getByRole('button', { name: 'Duyệt', exact: true }).click()
  await expect(refused.getByRole('alert')).toContainText('Sinh viên đã có một thực tập còn hiệu lực')
})
