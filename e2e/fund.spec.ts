import { expect, test, type Page } from '@playwright/test'
import {
  currentMonthInVietnam,
  dayMonthText,
  fundBalance,
  openFeature,
  openShortcut,
  openTab,
  previousMonthOf,
  signIn,
  todayInVietnam,
} from './support/app.ts'
import {
  createGoogleAccount,
  seedGroup,
  seedMembership,
  seedMonthlyFee,
  seedOtherTransaction,
  seedPlayer,
  seedSession,
  seedShuttlePurchase,
  uniqueUser,
  type SeedOpening,
} from './support/emulators.ts'

async function seedUserWithGroup(opening: SeedOpening) {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, { name: 'Cầu lông tối thứ Sáu', opening })
  return { user, groupId }
}

async function openApp(page: Page, user: Parameters<typeof signIn>[1]) {
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toBeVisible()
}

test('Tổng quan: Số dư, Công nợ, thu chi tháng, Kho cầu, cảnh báo Chưa chốt cầu, dòng sổ gần nhất mở được bản ghi gốc', async ({ page }) => {
  const month = currentMonthInVietnam()
  const prev = previousMonthOf(month)
  const today = todayInVietnam()
  // Mở sổ đầu tháng trước: 1.000.000đ, 24 quả trị giá 480.000đ (Giá bình quân 20.000đ).
  const { user, groupId } = await seedUserWithGroup({ date: `${prev}-01`, balance: 1_000_000, shuttleCount: 24, shuttleValue: 480_000 })
  const an = await seedPlayer(groupId, 'An')
  const binh = await seedPlayer(groupId, 'Bình')
  await seedMembership(groupId, an, prev)
  // Phí tháng trước 200.000đ, An đã đóng; tháng này theo mức tháng trước, An chưa đóng → nợ 200.000đ.
  await seedMonthlyFee(groupId, prev, 200_000, { [an]: `${prev}-05` })
  // Buổi chơi đã Chốt cầu: (100.000 + 4 × 20.000) / 2 = 90.000đ; Khách Bình chưa trả.
  await seedSession(groupId, {
    date: `${prev}-10`,
    courtFee: 100_000,
    shuttlesUsed: 4,
    participants: [{ playerId: an }, { playerId: binh }],
  })
  // Buổi chơi Chưa chốt cầu đã qua ngày.
  await seedSession(groupId, { date: `${prev}-20`, courtFee: 50_000, participants: [{ playerId: an }] })
  // Tháng này: nhập 1 Ống cầu 300.000đ, Giao dịch khác thu 150.000đ.
  await seedShuttlePurchase(groupId, { date: today, tubes: 1, amount: 300_000 })
  await seedOtherTransaction(groupId, { date: today, direction: 'income', description: 'Tài trợ', amount: 150_000 })

  await openApp(page, user)
  // 1.000.000 + 200.000 − 100.000 − 50.000 − 300.000 + 150.000.
  await expect(fundBalance(page)).toHaveText('900.000đ')
  await expect(page.getByTestId('overview-debts-total')).toHaveText('290.000đ')
  await expect(page.getByTestId('overview-debtor-count')).toHaveText('2 người đang nợ')
  await expect(page.getByTestId('overview-month-income')).toHaveText('+150.000đ')
  await expect(page.getByTestId('overview-month-expense')).toHaveText('−300.000đ')
  await expect(page.getByTestId('overview-month-net')).toHaveText('−150.000đ')
  // Kho cầu: 24 − 4 + 12 = 32 quả; Giá bình quân (20 × 20.000 + 300.000) / 32 = 21.875đ.
  await expect(page.getByTestId('overview-shuttle-count')).toHaveText('32 quả')
  await expect(page.getByTestId('overview-average-cost')).toHaveText('21.875đ/quả')
  await expect(page.getByRole('region', { name: 'Kho cầu' })).toContainText('2 ống + 8 quả')

  const overdue = page.getByRole('list', { name: 'Buổi chơi Chưa chốt cầu đã qua ngày' }).getByRole('listitem')
  await expect(overdue).toHaveCount(1)
  await expect(overdue).toContainText(dayMonthText(`${prev}-20`))

  const recent = page.getByRole('list', { name: 'Thu chi gần đây' })
  await expect(recent.getByRole('listitem')).toHaveCount(4)
  await expect(recent.getByRole('listitem').first()).toContainText('Tài trợ')
  await expect(recent.getByRole('listitem').first()).toContainText('+150.000đ')
  // Cuộn hết trang: dòng cuối cùng không bị Dock che (khoảng đệm dưới theo chiều cao thật của Dock).
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight))
  const lastBox = await recent.getByRole('listitem').last().boundingBox()
  const dockBox = await page.locator('.dock').boundingBox()
  expect(lastBox!.y + lastBox!.height).toBeLessThanOrEqual(dockBox!.y)

  // Xem tất cả → Sổ của tháng này; dòng sổ có Số dư sau dòng, bấm vào là đến bản ghi gốc.
  await page.getByRole('button', { name: 'Xem tất cả' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Sổ' })).toBeVisible()
  const ledger = page.getByRole('list', { name: 'Dòng sổ' })
  await expect(ledger.getByRole('listitem')).toHaveCount(2)
  const sponsor = ledger.getByRole('listitem', { name: 'Tài trợ' })
  await expect(sponsor).toContainText('Số dư sau: 900.000đ')
  await expect(ledger.getByRole('listitem', { name: 'Nhập cầu · 1 ống' })).toContainText('Số dư sau: 750.000đ')

  // Lọc tháng trước: Phí tháng, Buổi chơi (một dòng chi mỗi Buổi chơi).
  await page.getByRole('button', { name: 'Tháng trước' }).click()
  await expect(ledger.getByRole('listitem')).toHaveCount(3)
  await expect(ledger.getByRole('listitem', { name: /^Phí tháng .* · An$/ })).toContainText('+200.000đ')
  // Buổi chơi seed không có Giờ chơi (như dữ liệu cũ) nên đọc ra là 18:30–20:30.
  await ledger.getByRole('listitem', { name: new RegExp(`^Buổi chơi .*${dayMonthText(`${prev}-10`)} · 18:30–20:30$`) }).getByRole('button').click()
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`${dayMonthText(`${prev}-10`)} · 18:30–20:30$`) })).toBeVisible()

  // Dòng Giao dịch khác mở form sửa.
  await page.goto(`/groups/${groupId}/ledger`)
  await page.getByRole('list', { name: 'Dòng sổ' }).getByRole('listitem', { name: 'Tài trợ' }).getByRole('button').click()
  await expect(page.getByRole('heading', { level: 1, name: /^Sửa Giao dịch khác/ })).toBeVisible()
})

test('Giao dịch khác: ghi khoản chi, sửa thành khoản thu, xoá; Số dư tính lại theo', async ({ page }) => {
  const month = currentMonthInVietnam()
  const { user } = await seedUserWithGroup({ date: `${month}-01`, balance: 500_000, shuttleCount: 0, shuttleValue: 0 })
  await openApp(page, user)

  await openShortcut(page, 'Giao dịch', 'Giao dịch khác')
  await page.getByRole('button', { name: 'Ghi thu hoặc chi' }).click()
  await expect(page.getByRole('button', { name: 'Chi', exact: true })).toHaveAttribute('aria-pressed', 'true')
  await expect(page.getByLabel('Ngày')).toHaveValue(todayInVietnam())
  // Thiếu mô tả và số tiền thì không lưu.
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByText('Nhập số tiền.')).toBeVisible()
  await page.getByLabel('Mô tả').fill('Mua lưới')
  await page.getByLabel('Số tiền').fill('120000')
  await expect(page.getByTestId('other-transaction-amount')).toHaveText('−120.000đ')
  await page.getByRole('button', { name: 'Lưu' }).click()

  const row = page.getByRole('list', { name: 'Giao dịch khác' }).getByRole('listitem', { name: 'Mua lưới' })
  await expect(row).toContainText('−120.000đ')
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('380.000đ')

  // Sửa: đổi thành khoản thu 200.000đ.
  await openShortcut(page, 'Giao dịch', 'Giao dịch khác')
  await row.getByRole('button').click()
  await expect(page.getByRole('heading', { level: 1, name: /^Sửa Giao dịch khác/ })).toBeVisible()
  await page.getByRole('button', { name: 'Thu', exact: true }).click()
  await page.getByLabel('Số tiền').fill('200000')
  await page.getByRole('button', { name: 'Lưu' }).click()
  await expect(row).toContainText('+200.000đ')
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('700.000đ')

  // Xoá: hỏi lại trước khi xoá.
  await openShortcut(page, 'Giao dịch', 'Giao dịch khác')
  await row.getByRole('button').click()
  await page.getByRole('button', { name: 'Xoá Giao dịch khác' }).click()
  await page.getByRole('dialog', { name: /^Xoá Giao dịch khác/ }).getByRole('button', { name: 'Xoá' }).click()
  await expect(row).toHaveCount(0)
  await expect(page.getByText('Chưa có Giao dịch khác nào.')).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('500.000đ')
})

test('Kiểm quỹ: lệch dương và lệch âm ghi Điều chỉnh, khớp thì không ghi, xoá Điều chỉnh', async ({ page }) => {
  const month = currentMonthInVietnam()
  const { user } = await seedUserWithGroup({ date: `${month}-01`, balance: 500_000, shuttleCount: 0, shuttleValue: 0 })
  await openApp(page, user)

  async function countCash(amount: string) {
    await openTab(page, 'Tổng quan')
    await page.getByRole('button', { name: 'Kiểm quỹ', exact: true }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Kiểm quỹ' })).toBeVisible()
    await page.getByLabel('Tiền mặt đếm được').fill(amount)
  }

  // Thừa 20.000đ → Điều chỉnh +20.000đ.
  await countCash('520000')
  await expect(page.getByTestId('book-balance')).toHaveText('500.000đ')
  await expect(page.getByTestId('cash-difference')).toHaveText('Thừa 20.000đ so với sổ · Sẽ ghi Điều chỉnh +20.000đ')
  await page.getByRole('button', { name: 'Ghi Điều chỉnh' }).click()
  await expect(fundBalance(page)).toHaveText('520.000đ')

  // Thiếu 5.000đ → Điều chỉnh −5.000đ.
  await countCash('515000')
  await expect(page.getByTestId('cash-difference')).toHaveText('Thiếu 5.000đ so với sổ · Sẽ ghi Điều chỉnh −5.000đ')
  await page.getByRole('button', { name: 'Ghi Điều chỉnh' }).click()
  await expect(fundBalance(page)).toHaveText('515.000đ')

  // Khớp sổ → không ghi Điều chỉnh.
  await countCash('515000')
  await expect(page.getByTestId('cash-difference')).toHaveText('Khớp sổ')
  await page.getByRole('button', { name: 'Xong (khớp sổ)' }).click()
  await expect(fundBalance(page)).toHaveText('515.000đ')

  // Hai Điều chỉnh đã ghi; xoá Điều chỉnh −5.000đ (Kiểm quỹ nhầm).
  await openFeature(page, 'Kiểm quỹ')
  const adjustments = page.getByRole('list', { name: 'Điều chỉnh đã ghi' }).getByRole('listitem')
  await expect(adjustments).toHaveCount(2)
  await adjustments.filter({ hasText: '−5.000đ' }).getByRole('button').click()
  await expect(page.getByTestId('adjustment-amount')).toHaveText('−5.000đ')
  await page.getByRole('button', { name: 'Xoá Điều chỉnh' }).click()
  await page.getByRole('dialog', { name: /^Xoá Điều chỉnh/ }).getByRole('button', { name: 'Xoá' }).click()
  await expect(adjustments).toHaveCount(1)
  // Quay lại là về trang trước (trang Tính năng, nơi mở Kiểm quỹ).
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('520.000đ')

  // Điều chỉnh hiện trong Sổ.
  await openFeature(page, 'Sổ')
  await expect(page.getByRole('list', { name: 'Dòng sổ' }).getByRole('listitem', { name: 'Điều chỉnh (Kiểm quỹ)' })).toContainText('+20.000đ')
})

test('Công nợ: chi tiết từng khoản, thu một khoản, thu hết nợ của một người có xác nhận', async ({ page }) => {
  const month = currentMonthInVietnam()
  const prev = previousMonthOf(month)
  const { user, groupId } = await seedUserWithGroup({ date: `${prev}-01`, balance: 1_000_000, shuttleCount: 0, shuttleValue: 0 })
  const an = await seedPlayer(groupId, 'An')
  const binh = await seedPlayer(groupId, 'Bình')
  await seedMembership(groupId, an, prev)
  // Phí tháng 200.000đ từ tháng trước; An chưa đóng tháng nào → nợ 2 tháng.
  await seedMonthlyFee(groupId, prev, 200_000)
  // Buổi chơi đã Chốt cầu (0 quả): 100.000 / 2 = 50.000đ; Khách Bình chưa trả; An chưa hoàn lại Chi phí riêng 30.000đ.
  await seedSession(groupId, {
    date: `${prev}-10`,
    courtFee: 100_000,
    shuttlesUsed: 0,
    participants: [
      { playerId: an, personalCosts: [{ id: 'nuoc', description: 'Nước', amount: 30_000 }] },
      { playerId: binh },
    ],
  })
  await openApp(page, user)
  // 1.000.000 − (100.000 + 30.000).
  await expect(fundBalance(page)).toHaveText('870.000đ')

  await openFeature(page, 'Công nợ')
  await expect(page.getByTestId('debts-total')).toHaveText('480.000đ')
  await expect(page.getByTestId('debtor-count')).toHaveText('2 người đang nợ')
  const anItems = page.getByRole('list', { name: 'Các khoản nợ của An' }).getByRole('listitem')
  await expect(anItems).toHaveCount(3)
  await expect(anItems.nth(0)).toContainText(`Phí tháng ${Number(prev.slice(5))}/${prev.slice(0, 4)}`)
  await expect(anItems.nth(1)).toContainText(`Chi phí riêng Buổi chơi ${dayMonthText(`${prev}-10`)} · 18:30–20:30`)
  const binhItems = page.getByRole('list', { name: 'Các khoản nợ của Bình' }).getByRole('listitem')
  await expect(binhItems).toHaveCount(1)
  await expect(binhItems).toContainText(`Phần chia Buổi chơi ${dayMonthText(`${prev}-10`)} · 18:30–20:30`)

  // Thu một khoản: Bình trả Phần chia.
  await binhItems.getByRole('button', { name: 'Đã thu' }).click()
  await expect(page.getByRole('region', { name: 'Công nợ của Bình' })).toHaveCount(0)
  await expect(page.getByTestId('debts-total')).toHaveText('430.000đ')

  // Thu hết nợ của An: xác nhận, liệt kê các khoản sẽ được đánh dấu.
  await page.getByRole('region', { name: 'Công nợ của An' }).getByRole('button', { name: 'Thu hết 430.000đ' }).click()
  const sheet = page.getByRole('dialog', { name: 'Thu hết nợ của An?' })
  const listed = sheet.getByRole('list', { name: 'Các khoản sẽ được đánh dấu' }).getByRole('listitem')
  await expect(listed).toHaveCount(3)
  await expect(listed.nth(0)).toContainText('đánh dấu đã đóng')
  await expect(listed.nth(1)).toContainText('Chi phí riêng')
  await expect(listed.nth(1)).toContainText('đánh dấu đã hoàn lại')
  await expect(listed.nth(2)).toContainText('đánh dấu đã đóng')
  await expect(sheet.getByLabel('Ngày đóng Phí tháng')).toHaveValue(todayInVietnam())
  await sheet.getByRole('button', { name: 'Đã thu 430.000đ' }).click()
  await expect(page.getByTestId('debts-total')).toHaveText('0đ')
  await expect(page.getByTestId('debtor-count')).toHaveText('Không ai nợ Quỹ')

  // Số dư: 870.000 + 50.000 + 30.000 + 2 × 200.000. Quay lại từ Công nợ là về trang trước (trang Tính năng).
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('1.350.000đ')
  // Không ai nợ Quỹ: khối Công nợ ẩn.
  await expect(page.getByRole('region', { name: 'Công nợ' })).toHaveCount(0)
  // Phí tháng tháng này đã đóng hôm nay.
  await openTab(page, 'Phí tháng')
  await expect(page.getByTestId('monthly-fee-summary')).toContainText('1/1 người đã đóng')
})
