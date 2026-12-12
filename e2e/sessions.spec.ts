import { expect, test, type Page } from '@playwright/test'
import { dayMonthText, fundBalance, openRoster, openTab, signIn, todayInVietnam } from './support/app.ts'
import {
  createGoogleAccount,
  seedGroup,
  seedMembership,
  seedPlayer,
  seedSession,
  seedShuttlePurchase,
  uniqueUser,
} from './support/emulators.ts'

test.use({ permissions: ['clipboard-read', 'clipboard-write'] })

const nhom = {
  name: 'Cầu lông tối thứ Ba',
  opening: { date: '2026-01-01', balance: 2_000_000, shuttleCount: 0, shuttleValue: 0 },
}

async function seedUserWithGroup() {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, nhom)
  return { user, groupId }
}

const participant = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Người tham gia' }).getByRole('listitem', { name, exact: true })
const shareLine = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Phần chia từng người' }).getByRole('listitem', { name, exact: true })

test('Buổi chơi: tạo có Thành viên cố định và Khách, Phần chia tạm tính, Chốt cầu, đánh dấu đã trả', async ({ page }) => {
  const { user, groupId } = await seedUserWithGroup()
  const today = todayInVietnam()
  const an = await seedPlayer(groupId, 'An')
  const binh = await seedPlayer(groupId, 'Bình')
  await seedPlayer(groupId, 'Dũng')
  await seedMembership(groupId, an, '2026-01')
  await seedMembership(groupId, binh, '2026-01')
  // 2 Ống cầu giá 600.000đ → Giá bình quân 25.000đ/quả.
  await seedShuttlePurchase(groupId, { date: '2026-01-01', tubes: 2, amount: 600_000 })
  // Buổi chơi trước đó: Tiền sân 240.000đ là mặc định cho Buổi chơi mới.
  await seedSession(groupId, { date: '2026-01-06', courtFee: 240_000, participants: [] })

  await page.goto('/')
  await signIn(page, user)
  await openTab(page, 'Buổi chơi')
  await expect(page.getByText('Tháng này chưa có Buổi chơi nào.')).toBeVisible()
  await page.getByRole('button', { name: 'Thêm Buổi chơi' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Thêm Buổi chơi' })).toBeVisible()

  // Mặc định: hôm nay, Tiền sân của Buổi chơi trước, mọi Thành viên cố định có mặt.
  await expect(page.getByLabel('Ngày')).toHaveValue(today)
  await expect(page.getByLabel('Tiền sân')).toHaveValue('240.000')
  await expect(page.getByRole('list', { name: 'Người tham gia' }).getByRole('listitem')).toHaveCount(2)
  await expect(page.getByTestId('draft-share')).toHaveText('~120.000đ')

  // Chọn một lần: Khách từ Danh bạ và Khách mới gõ tên.
  await page.getByRole('button', { name: 'Thêm Khách' }).click()
  let sheet = page.getByRole('dialog', { name: 'Thêm Khách' })
  await sheet.getByRole('button', { name: /^Dũng/ }).click()
  await expect(sheet.getByRole('button', { name: /^Dũng/ })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByLabel('Tên Khách').fill('Em')
  await sheet.getByRole('button', { name: /Thêm “Em”/ }).click()
  await sheet.getByRole('button', { name: 'Thêm 2 người' }).click()
  await expect(sheet).toBeHidden()
  await expect(participant(page, 'Em')).toContainText('Khách')

  // Bình vắng, không tính; Chi phí chung và Chi phí riêng.
  await participant(page, 'Bình').getByRole('button', { name: 'Vắng, miễn' }).click()
  await page.getByRole('button', { name: '+ Chi phí chung' }).click()
  await page.getByLabel('Chi phí chung 1: mô tả').fill('Nước')
  await page.getByLabel('Chi phí chung 1: số tiền').fill('60000')
  await participant(page, 'An').getByRole('button', { name: 'Thêm Chi phí riêng cho An' }).click()
  await page.getByLabel('Chi phí riêng của An 1: mô tả').fill('Cuốn cán')
  await page.getByLabel('Chi phí riêng của An 1: số tiền').fill('20000')

  // Mẫu số chia 3 (An, Dũng, Em): (240.000 + 60.000) / 3 = 100.000đ, tạm tính.
  await expect(page.getByTestId('draft-share')).toHaveText('~100.000đ')
  await expect(participant(page, 'Dũng')).toContainText('Phải trả 100.000đ (tạm tính)')
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()

  // Chi tiết: header ghi thứ, ngày kèm Giờ chơi (Buổi chơi trước không có Giờ chơi nên mặc định 18:30–20:30).
  // Phần chia tạm tính, chưa đánh dấu đã trả được.
  await expect(
    page.getByRole('heading', { level: 1, name: new RegExp(`^T\\S+ ${dayMonthText(today)} · 18:30–20:30$`) }),
  ).toBeVisible()
  await expect(page.getByTestId('session-share')).toHaveText('100.000đ')
  await expect(page.getByRole('region', { name: 'Phần chia mỗi người' })).toContainText('tạm tính')
  await expect(shareLine(page, 'Dũng')).toContainText('100.000đ')
  await expect(shareLine(page, 'Dũng').getByRole('button', { name: 'Dũng: Đã trả' })).toBeDisabled()
  await expect(page.getByTestId('share-message')).toContainText('(tạm tính, chưa gồm cầu)')

  // Chưa nhập số cầu: khung xanh chỉ hiện "?", bấm vào mở sheet Chốt cầu.
  await page.getByRole('button', { name: 'Số cầu: chưa nhập' }).click()
  await expect(page.getByRole('dialog', { name: 'Chốt cầu' })).toBeVisible()
  await page.getByRole('dialog', { name: 'Chốt cầu' }).getByRole('button', { name: 'Đóng' }).click()
  await expect(page.getByRole('dialog', { name: 'Chốt cầu' })).toBeHidden()

  // Thanh dưới khi Chưa chốt cầu: nút Sao chép chỉ có icon, vẫn sao chép được.
  await page.getByRole('button', { name: 'Sao chép nội dung' }).click()
  await expect(page.getByText('Đã sao chép nội dung')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toContain('(tạm tính, chưa gồm cầu)')

  // Chốt cầu 6 quả × 25.000đ: (300.000 + 150.000) / 3 = 150.000đ.
  await page.getByRole('button', { name: 'Chốt cầu', exact: true }).click()
  sheet = page.getByRole('dialog', { name: 'Chốt cầu' })
  await sheet.getByLabel('Số quả cầu đã dùng').fill('6')
  await expect(sheet.getByTestId('settle-share')).toHaveText('150.000đ')
  await expect(sheet).toContainText('Kho cầu sau Buổi chơi này: 18 quả')
  await sheet.getByRole('button', { name: 'Chốt 6 quả' }).click()
  await expect(sheet).toBeHidden()

  await expect(page.getByTestId('session-share')).toHaveText('150.000đ')
  const costs = page.getByRole('region', { name: 'Chi phí của Buổi chơi' })
  await expect(costs).toContainText('Tiền cầu · 6 quả × 25.000đ')
  await expect(page.getByTestId('session-total')).toHaveText('450.000đ')
  await expect(page.getByTestId('split-count')).toHaveText('3 người')
  await expect(shareLine(page, 'Dũng')).toContainText('150.000đ')
  await expect(shareLine(page, 'Dũng')).toContainText('Chưa trả')
  await expect(shareLine(page, 'An')).not.toContainText('Quỹ gánh Phần chia')
  await expect(shareLine(page, 'An')).toContainText('Chưa hoàn lại 20.000đ')
  await expect(shareLine(page, 'Bình')).toContainText('Vắng, miễn')
  await expect(page.getByTestId('share-message')).toContainText('3 người, mỗi người 150k. Khách: Dũng 150k, Em 150k.')

  // Đánh dấu Khách đã trả, bỏ đánh dấu khi bấm nhầm, Thành viên cố định hoàn lại Chi phí riêng.
  await shareLine(page, 'Dũng').getByRole('button', { name: 'Dũng: Đã trả' }).click()
  await expect(shareLine(page, 'Dũng')).toContainText('Đã trả')
  await shareLine(page, 'Em').getByRole('button', { name: 'Em: Đã trả' }).click()
  await expect(shareLine(page, 'Em').getByRole('button', { name: 'Em: Đã trả' })).toHaveAttribute('aria-pressed', 'true')
  await shareLine(page, 'Em').getByRole('button', { name: 'Em: Đã trả' }).click()
  await expect(shareLine(page, 'Em')).toContainText('Chưa trả')
  await shareLine(page, 'An').getByRole('button', { name: 'An: Đã hoàn lại Chi phí riêng' }).click()
  await expect(shareLine(page, 'An')).toContainText('Đã hoàn lại Chi phí riêng')

  // Sao chép văn bản gửi nhóm chat. Nhóm chưa có QR Quỹ thì không có nút QR.
  await expect(page.getByRole('button', { name: 'Mở QR Quỹ' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Sao chép nội dung' }).click()
  await expect(page.getByText('Đã sao chép nội dung')).toBeVisible()
  const copied = await page.evaluate(() => navigator.clipboard.readText())
  expect(copied).toMatch(new RegExp(`^Buổi T\\S+ ${dayMonthText(today)} · 18:30–20:30: sân `))
  expect(copied).toContain('Khách: Dũng 150k, Em 150k.')

  // Danh sách theo tháng: còn Em chưa trả.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  const row = page.getByRole('list', { name: 'Buổi chơi trong tháng' }).getByRole('listitem')
  await expect(row).toHaveCount(1)
  await expect(row).toContainText('4 người · 6 quả')
  await expect(row).toContainText('150.000đ/người')
  await expect(row).toContainText('1 người chưa trả')

  // Bấm vào phần bên phải của dòng (giá, nhãn) cũng mở chi tiết Buổi chơi.
  const tag = await row.getByText('1 người chưa trả').boundingBox()
  await page.mouse.click(tag!.x + tag!.width / 2, tag!.y + tag!.height / 2)
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`${dayMonthText(today)} · 18:30–20:30$`) })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()

  // Số dư: 2.000.000 − 600.000 (nhập cầu) − 240.000 (Buổi chơi trước) − 320.000 (sân, Nước, Cuốn cán)
  // + 150.000 (Dũng trả) + 20.000 (An hoàn lại) = 1.010.000đ.
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('1.010.000đ')
})

test('Buổi chơi: cảnh báo, sửa, xoá, mở từ chi tiết Người chơi', async ({ page }) => {
  const { user, groupId } = await seedUserWithGroup()
  const today = todayInVietnam()
  const an = await seedPlayer(groupId, 'An')
  await seedSession(groupId, { date: today, courtFee: 200_000, participants: [] })
  await seedSession(groupId, { date: today, courtFee: 100_000, shuttlesUsed: 3, participants: [{ playerId: an }] })

  await page.goto('/')
  await signIn(page, user)
  await openTab(page, 'Buổi chơi')
  const rows = page.getByRole('list', { name: 'Buổi chơi trong tháng' }).getByRole('listitem')
  await expect(rows).toHaveCount(2)
  // Mới nhất trước (cùng ngày thì Buổi chơi tạo sau đứng trước).
  await expect(rows.nth(0)).toContainText('3 quả')
  await expect(rows.nth(1)).toContainText('Chưa chốt cầu')

  // Mẫu số chia bằng 0.
  await rows.nth(1).getByRole('button').click()
  await expect(page.getByText('Mẫu số chia bằng 0')).toBeVisible()
  await expect(page.getByTestId('session-share')).toHaveText('0đ')

  // Xoá (có xác nhận).
  await page.getByRole('button', { name: 'Xoá Buổi chơi' }).click()
  await page.getByRole('dialog', { name: `Xoá Buổi chơi ${dayMonthText(today)}?` }).getByRole('button', { name: 'Xoá' }).click()
  await expect(rows).toHaveCount(1)

  // Dùng quá Kho cầu (Kho cầu đang có 0 quả).
  await rows.nth(0).getByRole('button').click()
  await expect(page.getByText('Số quả dùng vượt Kho cầu 3 quả')).toBeVisible()
  await expect(page.getByText('Kho cầu chưa có Giá bình quân')).toBeVisible()

  // Sửa Tiền sân và số quả: mọi con số tự tính lại.
  await page.getByRole('button', { name: 'Sửa Buổi chơi' }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: `Sửa Buổi chơi ${dayMonthText(today)}` })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Nhập số cầu đã dùng' })).toHaveAttribute('aria-pressed', 'true')
  await page.getByLabel('Tiền sân').fill('150000')
  await page.getByLabel('Số quả cầu đã dùng').fill('0')
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByTestId('session-share')).toHaveText('150.000đ')
  await expect(page.getByText('Số quả dùng vượt Kho cầu')).toBeHidden()

  // Từ chi tiết Người chơi mở được Buổi chơi.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await openRoster(page)
  await page.getByRole('button', { name: /^An/ }).click()
  await page.getByRole('list', { name: 'Buổi chơi đã tham gia' }).getByRole('button').click()
  await expect(page.getByTestId('session-share')).toHaveText('150.000đ')
})

test('Buổi chơi: chọn Giờ chơi bằng sheet, báo lỗi khi giờ kết thúc không sau giờ bắt đầu', async ({ page }) => {
  const { user, groupId } = await seedUserWithGroup()
  const today = todayInVietnam()
  // Buổi chơi trước: Giờ chơi 19:00–21:00 là mặc định cho Buổi chơi mới.
  await seedSession(groupId, { date: '2026-01-06', playTime: { start: '19:00', end: '21:00' }, courtFee: 240_000, participants: [] })
  // Buổi chơi cùng ngày hôm nay, tạo trước nhưng bắt đầu muộn hơn.
  await seedSession(groupId, { date: today, playTime: { start: '20:00', end: '22:00' }, courtFee: 100_000, participants: [] })

  await page.goto('/')
  await signIn(page, user)
  await openTab(page, 'Buổi chơi')
  await page.getByRole('button', { name: 'Thêm Buổi chơi' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Thêm Buổi chơi' })).toBeVisible()
  // Đổi sang hôm nay thì mặc định theo Buổi chơi gần nhất trước hôm nay (06/01): 19:00–21:00.
  await expect(page.getByRole('button', { name: 'Giờ bắt đầu: 19:00' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Giờ kết thúc: 21:00' })).toBeVisible()

  // Giờ kết thúc 18:45, trước giờ bắt đầu: báo lỗi ngay dưới ô, không lưu được.
  await page.getByRole('button', { name: 'Giờ kết thúc: 21:00' }).click()
  const sheet = page.getByRole('dialog', { name: 'Giờ kết thúc' })
  await sheet.getByRole('group', { name: 'Giờ' }).getByRole('button', { name: '18', exact: true }).click()
  await sheet.getByRole('group', { name: 'Phút' }).getByRole('button', { name: ':45' }).click()
  await expect(sheet.getByRole('button', { name: '18', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await sheet.getByRole('button', { name: 'Xong · 18:45' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Giờ kết thúc phải sau giờ bắt đầu.')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Thêm Buổi chơi' })).toBeVisible()

  // Bằng giờ bắt đầu cũng là lỗi.
  await page.getByRole('button', { name: 'Giờ kết thúc: 18:45' }).click()
  await sheet.getByRole('button', { name: '19', exact: true }).click()
  await sheet.getByRole('button', { name: ':00' }).click()
  await sheet.getByRole('button', { name: 'Xong · 19:00' }).click()
  await expect(page.getByText('Giờ kết thúc phải sau giờ bắt đầu.')).toBeVisible()

  // Sửa lại 21:15 thì hết lỗi, lưu được.
  await page.getByRole('button', { name: 'Giờ kết thúc: 19:00' }).click()
  await sheet.getByRole('button', { name: '21', exact: true }).click()
  await sheet.getByRole('button', { name: ':15' }).click()
  await sheet.getByRole('button', { name: 'Xong · 21:15' }).click()
  await expect(page.getByText('Giờ kết thúc phải sau giờ bắt đầu.')).toBeHidden()
  await page.getByRole('button', { name: 'Lưu', exact: true }).click()

  // Chi tiết: Giờ chơi trên header và trên khung xanh.
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`${dayMonthText(today)} · 19:00–21:15$`) })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Phần chia mỗi người' })).toContainText('19:00–21:15')

  // Danh sách: cùng ngày xếp theo giờ bắt đầu (mới nhất trước), không theo thời điểm tạo.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  const rows = page.getByRole('list', { name: 'Buổi chơi trong tháng' }).getByRole('listitem')
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toContainText(`${dayMonthText(today)} · 20:00–22:00`)
  await expect(rows.nth(1)).toContainText(`${dayMonthText(today)} · 19:00–21:15`)

  // Sửa Buổi chơi giữ Giờ chơi đã lưu.
  await rows.nth(1).getByRole('button').click()
  await page.getByRole('button', { name: 'Sửa Buổi chơi' }).click()
  await expect(page.getByRole('button', { name: 'Giờ bắt đầu: 19:00' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Giờ kết thúc: 21:15' })).toBeVisible()
})
