// Trang Tính năng của Nhóm và lối tắt Tổng quan (issue #44).
import { expect, test } from '@playwright/test'
import { featureList, fundBalance, openFeatures, openTab, shortcutStrip, signIn } from './support/app.ts'
import { createGoogleAccount, seedGroup, uniqueUser } from './support/emulators.ts'

const nhom = {
  name: 'Cầu lông tối thứ Sáu',
  opening: { date: '2026-01-01', balance: 300_000, shuttleCount: 0, shuttleValue: 0 },
}

test('ghim, bỏ ghim lối tắt Tổng quan; tối đa 4 mục; "Tất cả" mở trang Tính năng', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  await seedGroup(uid, nhom)
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('300.000đ')

  // Mặc định: QR Quỹ, Danh bạ, Giao dịch khác (theo thứ tự danh sách); chip cuối luôn là "Tất cả".
  const chips = shortcutStrip(page).getByRole('button')
  await expect(chips).toHaveText(['QR Quỹ', 'Danh bạ', 'Giao dịch', 'Tất cả'])

  // "Tất cả" mở trang Tính năng.
  await shortcutStrip(page).getByRole('button', { name: 'Tất cả' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()
  const preview = page.getByRole('list', { name: 'Lối tắt đang ghim' }).getByRole('listitem')
  await expect(preview).toHaveText(['QR Quỹ', 'Danh bạ', 'Giao dịch', 'Còn trống'])
  await expect(featureList(page).getByRole('listitem')).toHaveText([
    /^Sửa Nhóm và Mở sổ/,
    /^QR QuỹChưa có/,
    /^Danh bạ/,
    /^Sổ/,
    /^Công nợ/,
    /^Giao dịch khác/,
    /^Kiểm quỹ/,
    /^Tài khoản liên kết/,
  ])
  const pin = (title: string) => page.getByRole('button', { name: `Ghim ${title} lên Tổng quan` })
  await expect(pin('Danh bạ')).toHaveAttribute('aria-pressed', 'true')
  await expect(pin('Sổ')).toHaveAttribute('aria-pressed', 'false')

  // Bỏ ghim QR Quỹ, ghim thêm Kiểm quỹ và Sổ: lối tắt xếp theo thứ tự danh sách, không theo thứ tự ghim.
  await pin('QR Quỹ').click()
  await expect(pin('QR Quỹ')).toHaveAttribute('aria-pressed', 'false')
  await pin('Kiểm quỹ').click()
  await pin('Sổ').click()
  await expect(pin('Sổ')).toHaveAttribute('aria-pressed', 'true')
  await expect(preview).toHaveText(['Danh bạ', 'Sổ', 'Giao dịch', 'Kiểm quỹ'])

  // Đã đủ 4 mục: ghim mục thứ 5 bị chặn kèm toast.
  await pin('Công nợ').click()
  await expect(page.getByRole('status').getByText('Tối đa 4 lối tắt. Bỏ ghim một mục trước.')).toBeVisible()
  await expect(pin('Công nợ')).toHaveAttribute('aria-pressed', 'false')
  await expect(preview).toHaveText(['Danh bạ', 'Sổ', 'Giao dịch', 'Kiểm quỹ'])

  // Bỏ ghim Danh bạ; quay lại Tổng quan thì dải chip đổi theo.
  await pin('Danh bạ').click()
  await expect(pin('Danh bạ')).toHaveAttribute('aria-pressed', 'false')
  await expect(preview).toHaveText(['Sổ', 'Giao dịch', 'Kiểm quỹ', 'Còn trống'])
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(chips).toHaveText(['Sổ', 'Giao dịch', 'Kiểm quỹ', 'Tất cả'])

  // Lựa chọn lưu trên máy: tải lại vẫn giữ.
  await page.reload()
  await expect(chips).toHaveText(['Sổ', 'Giao dịch', 'Kiểm quỹ', 'Tất cả'])

  // Chip mở đúng màn.
  await shortcutStrip(page).getByRole('button', { name: 'Sổ', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sổ' })).toBeVisible()
})

test('tab Thêm mở trang Tính năng; mỗi dòng mở màn tương ứng, quay lại về trang Tính năng', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  await seedGroup(uid, nhom)
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toBeVisible()

  // Tab Thêm không còn các mục tính năng của Nhóm, chỉ còn dòng "Tính năng của Nhóm".
  await openTab(page, 'Thêm')
  await expect(page.getByRole('button', { name: /^Danh bạ/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /^Kiểm quỹ/ })).toHaveCount(0)
  await openFeatures(page)
  await expect(page.getByRole('heading', { level: 2, name: nhom.name })).toBeVisible()

  // Bấm cả dòng (cả vùng ngoài chữ) mở màn tương ứng.
  await featureList(page).getByRole('listitem', { name: 'Công nợ', exact: true }).click({ position: { x: 5, y: 5 } })
  await expect(page.getByRole('heading', { level: 1, name: 'Công nợ' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()

  // Mở thẳng một màn bằng link (không có trang trước): quay lại về trang Tính năng.
  await page.goto(page.url().replace(/\/features$/, '/cash-count'))
  await expect(page.getByRole('heading', { level: 1, name: 'Kiểm quỹ' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()
})
