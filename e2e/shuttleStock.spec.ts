import { expect, test } from '@playwright/test'
import { fundBalance, openTab, shuttleStock, signIn, todayInVietnam } from './support/app.ts'
import { createGoogleAccount, seedGroup, seedPlayer, seedSession, seedShuttlePurchase, uniqueUser } from './support/emulators.ts'

async function seedUserWithGroup(opening: { shuttleCount: number; shuttleValue: number }) {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, {
    name: 'Cầu lông tối thứ Năm',
    opening: { date: '2026-01-01', balance: 1_000_000, ...opening },
  })
  return { user, groupId }
}

test('Kho cầu: ghi Lần nhập cầu theo giá ống có quả lẻ, sửa Tổng tiền, rồi xoá', async ({ page }) => {
  // Mở sổ: 12 quả trị giá 240.000đ → Giá bình quân 20.000đ/quả.
  const { user } = await seedUserWithGroup({ shuttleCount: 12, shuttleValue: 240_000 })

  await page.goto('/')
  await signIn(page, user)
  await openTab(page, 'Kho cầu')
  await expect(shuttleStock(page).count).toHaveText('12 quả')
  await expect(shuttleStock(page).summary).toHaveText('1 ống · Giá bình quân 20.000đ/quả')

  // Ghi Lần nhập cầu: 2 Ống cầu × 300.000đ + 6 quả lẻ theo giá ống (25.000đ/quả) = 750.000đ.
  await page.getByRole('button', { name: 'Nhập cầu' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Nhập cầu' })).toBeVisible()
  await expect(page.getByLabel('Ngày')).toHaveValue(todayInVietnam())
  await page.getByRole('button', { name: 'Thêm 1 ống' }).click()
  await page.getByLabel('Giá 1 Ống cầu').fill('300000')
  await page.getByRole('button', { name: '+ Có mua thêm quả lẻ' }).click()
  await page.getByLabel('Số quả lẻ').fill('6')
  await expect(page.getByRole('button', { name: 'Tính theo giá ống' })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Tổng tiền')).toHaveValue('750.000')
  await page.getByLabel('Tổng tiền').fill('123000')
  // Tổng tiền gõ tay khác số theo giá: link "Dùng số này" ở cuối trang không bị Dock che, bấm được.
  const useSuggested = page.getByRole('button', { name: 'Dùng số này' })
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  await useSuggested.scrollIntoViewIfNeeded()
  await expect(useSuggested).toBeInViewport()
  const linkBox = await useSuggested.boundingBox()
  const dockBox = await page.locator('.dock').boundingBox()
  expect(linkBox!.y + linkBox!.height).toBeLessThanOrEqual(dockBox!.y)
  await useSuggested.click()
  await expect(page.getByLabel('Tổng tiền')).toHaveValue('750.000')
  // Kho cầu 42 quả, Giá bình quân (240.000 + 750.000) / 42 ≈ 23.571đ.
  await expect(page.getByTestId('stock-after')).toHaveText('12 → 42 quả')
  await expect(page.getByTestId('average-cost-after')).toHaveText('23.571đ/quả')
  await page.getByRole('button', { name: 'Lưu' }).click()

  await expect(shuttleStock(page).count).toHaveText('42 quả')
  await expect(shuttleStock(page).summary).toHaveText('3 ống + 6 quả · Giá bình quân 23.571đ/quả')
  const purchaseRow = page.getByRole('button', { name: /^Nhập 2 ống \+ 6 quả lẻ/ })
  await expect(purchaseRow).toContainText('Chi 750.000đ')
  await expect(purchaseRow).toContainText('Còn 42 quả · Giá bình quân 23.571đ/quả')

  // Lần nhập cầu là khoản chi của Quỹ: 1.000.000 − 750.000.
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('250.000đ')

  // Sửa: tổng thực trả 690.000đ → Giá bình quân (240.000 + 690.000) / 42 ≈ 22.143đ.
  await openTab(page, 'Kho cầu')
  await purchaseRow.click()
  await expect(page.getByRole('heading', { level: 1, name: /^Sửa Lần nhập cầu/ })).toBeVisible()
  await expect(page.getByLabel('Tổng tiền')).toHaveValue('750.000')
  await page.getByLabel('Tổng tiền').fill('690000')
  await expect(page.getByTestId('average-cost-after')).toHaveText('22.143đ/quả')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(shuttleStock(page).summary).toHaveText('3 ống + 6 quả · Giá bình quân 22.143đ/quả')
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('310.000đ')

  // Xoá: hỏi lại trước khi xoá; Kho cầu và Số dư về như trước.
  await openTab(page, 'Kho cầu')
  await purchaseRow.click()
  await page.getByRole('button', { name: 'Xoá Lần nhập cầu' }).click()
  const confirm = page.getByRole('dialog', { name: /^Xoá Lần nhập cầu/ })
  await confirm.getByRole('button', { name: 'Xoá' }).click()
  await expect(shuttleStock(page).count).toHaveText('12 quả')
  await expect(purchaseRow).toHaveCount(0)
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('1.000.000đ')
})

test('Lịch sử Kho cầu: Buổi chơi dùng quá Kho cầu có cảnh báo và mở được chi tiết Buổi chơi', async ({ page }) => {
  const { user, groupId } = await seedUserWithGroup({ shuttleCount: 0, shuttleValue: 0 })
  const an = await seedPlayer(groupId, 'An')
  await seedShuttlePurchase(groupId, { date: '2026-01-02', tubes: 1, amount: 300_000 })
  await seedShuttlePurchase(groupId, { date: '2026-01-03', tubes: 1, looseShuttles: 6, amount: 540_000 })
  // Dùng 35 quả khi Kho cầu chỉ có 30 → thiếu 5 quả.
  await seedSession(groupId, { date: '2026-01-05', courtFee: 200_000, shuttlesUsed: 35, participants: [{ playerId: an }] })

  await page.goto('/')
  await signIn(page, user)
  await openTab(page, 'Kho cầu')
  await expect(shuttleStock(page).count).toHaveText('−5 quả')
  // Giá bình quân sau lần nhập thứ hai: (300.000 + 540.000) / 30 = 28.000đ; Buổi chơi giữ giá đó.
  await expect(shuttleStock(page).summary).toHaveText('thiếu 5 quả · Giá bình quân 28.000đ/quả')

  const history = page.getByRole('region', { name: 'Lịch sử Kho cầu tháng 1/2026' })
  await expect(history.getByRole('button', { name: /^Nhập 1 ống/ }).filter({ hasText: 'Chi 300.000đ' })).toContainText('Còn 12 quả · Giá bình quân 25.000đ/quả')
  await expect(history.getByRole('button', { name: /^Nhập 1 ống \+ 6 quả lẻ/ })).toContainText('Còn 30 quả · Giá bình quân 28.000đ/quả')
  const sessionRow = history.getByRole('button', { name: /^Buổi chơi T2 05\/01/ })
  await expect(sessionRow).toContainText('Còn −5 quả')
  await expect(sessionRow).toContainText('Dùng quá Kho cầu 5 quả')
  await expect(history.getByRole('listitem').filter({ hasText: 'Dùng quá Kho cầu' })).toContainText('−35 quả')

  await sessionRow.click()
  await expect(page.getByRole('heading', { level: 1, name: 'T2 05/01 · 18:30–20:30' })).toBeVisible()
})
