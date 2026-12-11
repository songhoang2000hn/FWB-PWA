// QR Quỹ (issue #45, ADR 0009): đọc ảnh QR trên máy, chỉ lưu chuỗi thanh toán, vẽ lại QR.
import { expect, test, type Page } from '@playwright/test'
import { fundBalance, openFeature, openTab, shortcutStrip, signIn, todayInVietnam } from './support/app.ts'
import { createGoogleAccount, readGroup, seedGroup, seedPlayer, seedSession, uniqueUser } from './support/emulators.ts'
import { FAKE_PAYMENT_PAYLOAD, imageWithoutQr, qrImage } from './support/qrImages.ts'

const nhom = {
  name: 'Cầu lông tối thứ Hai',
  opening: { date: '2026-01-01', balance: 400_000, shuttleCount: 0, shuttleValue: 0 },
}

/** Nhóm có một Buổi chơi đã Chốt cầu hôm nay; trả về id Nhóm. */
async function signInWithSession(page: Page): Promise<string> {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, nhom)
  const an = await seedPlayer(groupId, 'An')
  await seedSession(groupId, { date: todayInVietnam(), courtFee: 200_000, shuttlesUsed: 0, participants: [{ playerId: an }] })
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toBeVisible()
  return groupId
}

const fullscreenQr = (page: Page) => page.getByRole('dialog', { name: `QR: ${nhom.name}` })
const qrCard = (page: Page) => page.getByRole('img', { name: `QR Quỹ của ${nhom.name}` })

/** Bấm nút quay lại trên header. */
async function back(page: Page) {
  await page.getByRole('button', { name: 'Quay lại' }).click()
}

/** Mở chi tiết Buổi chơi (tab Buổi chơi → dòng đầu). Quay lại thì về tab Buổi chơi. */
async function openSessionDetail(page: Page) {
  await openTab(page, 'Buổi chơi')
  await page.getByRole('list', { name: 'Buổi chơi trong tháng' }).getByRole('listitem').first().click()
  await expect(page.getByRole('button', { name: 'Sao chép nội dung' })).toBeVisible()
}

test('QR Quỹ: chip mở màn QR khi chưa có; ảnh sai bị từ chối; tải QR lên thì hiện ở màn QR, chip và chi tiết Buổi chơi; xoá thì mất', async ({
  page,
}) => {
  const groupId = await signInWithSession(page)

  // Chưa có QR: chip QR Quỹ mở màn QR Quỹ (trạng thái trống); chi tiết Buổi chơi không có nút QR.
  await openSessionDetail(page)
  await expect(page.getByRole('button', { name: 'Mở QR Quỹ' })).toHaveCount(0)
  await back(page)
  await openTab(page, 'Tổng quan')
  await shortcutStrip(page).getByRole('button', { name: 'QR Quỹ' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'QR Quỹ' })).toBeVisible()
  await expect(page.getByText('Nhóm chưa có QR Quỹ.', { exact: false })).toBeVisible()

  // Ảnh không có QR, ảnh QR không phải mã thanh toán: báo lỗi, không lưu gì.
  await page.getByLabel('Chọn ảnh QR').setInputFiles(imageWithoutQr())
  await expect(page.getByRole('alert')).toHaveText('Không đọc được QR thanh toán, thử ảnh rõ hơn.')
  await page.getByLabel('Chọn ảnh QR').setInputFiles(qrImage('https://example.com/khong-phai-ma-thanh-toan'))
  await expect(page.getByRole('alert')).toHaveText('Ảnh có QR nhưng không phải QR thanh toán. Chọn ảnh QR chuyển khoản.')
  expect((await readGroup(groupId)).fundQr).toBeUndefined()

  // Ảnh QR thanh toán: lưu chuỗi đọc được, vẽ lại QR trên thẻ trắng.
  await page.getByLabel('Chọn ảnh QR').setInputFiles(qrImage(FAKE_PAYMENT_PAYLOAD))
  await expect(page.getByRole('status').getByText('Đã lưu QR Quỹ')).toBeVisible()
  await expect(qrCard(page)).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByText('Quét để chuyển tiền vào Quỹ')).toBeVisible()
  await expect.poll(async () => (await readGroup(groupId)).fundQr).toBe(FAKE_PAYMENT_PAYLOAD)

  // QR app vẽ lại đọc ra đúng chuỗi cũ: chụp QR trên màn hình rồi dùng làm ảnh "Đổi QR".
  const redrawn = await qrCard(page).screenshot()
  await page.getByLabel('Đổi QR').setInputFiles({ name: 'chup-man-hinh.png', mimeType: 'image/png', buffer: redrawn })
  await expect(page.getByRole('status').getByText('Đã lưu QR Quỹ')).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  expect((await readGroup(groupId)).fundQr).toBe(FAKE_PAYMENT_PAYLOAD)

  // Mở toàn màn hình: nền trắng kể cả ở chế độ tối.
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.getByRole('button', { name: 'Mở toàn màn hình' }).click()
  await expect(fullscreenQr(page)).toBeVisible()
  await expect(fullscreenQr(page)).toContainText('Quét để chuyển tiền vào Quỹ')
  await expect(fullscreenQr(page)).toHaveCSS('background-color', 'rgb(255, 255, 255)')
  await fullscreenQr(page).getByRole('button', { name: 'Đóng' }).click()
  await expect(fullscreenQr(page)).toBeHidden()
  await page.emulateMedia({ colorScheme: 'light' })

  // Đã có QR: chip QR Quỹ mở thẳng QR toàn màn hình.
  await back(page)
  await shortcutStrip(page).getByRole('button', { name: 'QR Quỹ' }).click()
  await expect(fullscreenQr(page)).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(fullscreenQr(page)).toBeHidden()

  // Chi tiết Buổi chơi: nút QR sau nút Sao chép nội dung, mở QR toàn màn hình.
  await openSessionDetail(page)
  await page.getByRole('button', { name: 'Mở QR Quỹ' }).click()
  await expect(fullscreenQr(page)).toBeVisible()
  await fullscreenQr(page).getByRole('button', { name: 'Đóng' }).click()
  await back(page)

  // Trang Tính năng ghi Đã có; xoá QR (có hỏi lại) thì về trạng thái trống.
  await openFeature(page, 'QR Quỹ')
  await page.getByRole('button', { name: 'Xoá QR' }).click()
  await page.getByRole('dialog', { name: 'Xoá QR Quỹ?' }).getByRole('button', { name: 'Xoá QR' }).click()
  await expect(page.getByRole('status').getByText('Đã xoá QR Quỹ')).toBeVisible()
  await expect(page.getByLabel('Chọn ảnh QR')).toBeAttached()
  await expect.poll(async () => (await readGroup(groupId)).fundQr).toBeUndefined()

  // Nút QR ở chi tiết Buổi chơi biến mất; chip lại mở màn QR Quỹ.
  await back(page)
  await back(page)
  await openSessionDetail(page)
  await expect(page.getByRole('button', { name: 'Mở QR Quỹ' })).toHaveCount(0)
  await back(page)
  await openTab(page, 'Tổng quan')
  await shortcutStrip(page).getByRole('button', { name: 'QR Quỹ' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'QR Quỹ' })).toBeVisible()
})

test('QR Quỹ trong form Sửa Nhóm: tải lên, lưu; xoá trong form rồi lưu', async ({ page }) => {
  const groupId = await signInWithSession(page)

  await openFeature(page, 'Sửa Nhóm và Mở sổ')
  await page.getByLabel('Tải ảnh QR lên (không bắt buộc)').setInputFiles(imageWithoutQr())
  await expect(page.getByRole('alert')).toHaveText('Không đọc được QR thanh toán, thử ảnh rõ hơn.')
  await page.getByLabel('Tải ảnh QR lên (không bắt buộc)').setInputFiles(qrImage(FAKE_PAYMENT_PAYLOAD))
  await expect(page.getByRole('img', { name: 'QR Quỹ đã chọn' })).toBeVisible()
  await expect(page.getByText('Đã có QR Quỹ')).toBeVisible()
  // Chưa bấm Lưu thì chưa lưu gì.
  expect((await readGroup(groupId)).fundQr).toBeUndefined()
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()
  await expect(page.getByRole('list', { name: 'Tính năng của Nhóm' }).getByRole('listitem', { name: 'QR Quỹ' })).toContainText('Đã có')
  await expect.poll(async () => (await readGroup(groupId)).fundQr).toBe(FAKE_PAYMENT_PAYLOAD)

  // Mở lại form: thấy QR đã lưu; Xoá rồi Lưu thì Nhóm không còn QR.
  await page.getByRole('list', { name: 'Tính năng của Nhóm' }).getByRole('button', { name: /^Sửa Nhóm và Mở sổ/ }).click()
  await page.getByRole('button', { name: 'Xoá QR Quỹ' }).click()
  await expect(page.getByLabel('Tải ảnh QR lên (không bắt buộc)')).toBeAttached()
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('list', { name: 'Tính năng của Nhóm' }).getByRole('listitem', { name: 'QR Quỹ' })).toContainText('Chưa có')
  await expect.poll(async () => (await readGroup(groupId)).fundQr).toBeUndefined()
})

test('tạo Nhóm kèm QR Quỹ', async ({ page }) => {
  await page.goto('/')
  await signIn(page, uniqueUser())
  await expect(page.getByRole('heading', { name: 'Tạo Nhóm đầu tiên' })).toBeVisible()
  await page.getByLabel('Tên Nhóm').fill(nhom.name)
  await page.getByLabel('Tải ảnh QR lên (không bắt buộc)').setInputFiles(qrImage(FAKE_PAYMENT_PAYLOAD))
  await expect(page.getByRole('img', { name: 'QR Quỹ đã chọn' })).toBeVisible()
  await page.getByRole('button', { name: 'Tạo Nhóm' }).click()
  await expect(fundBalance(page)).toBeVisible()
  await shortcutStrip(page).getByRole('button', { name: 'QR Quỹ' }).click()
  await expect(fullscreenQr(page)).toBeVisible()
  const groupId = new URL(page.url()).pathname.split('/')[2]!
  expect((await readGroup(groupId)).fundQr).toBe(FAKE_PAYMENT_PAYLOAD)
})
