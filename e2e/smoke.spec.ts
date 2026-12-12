// Bộ smoke E2E (issue #14): vài luồng xuyên suốt để chắc các lớp (Auth, Firestore + Security Rules,
// lớp dữ liệu, module domain, giao diện, service worker) ghép đúng với nhau. Quy tắc tính đã được test
// ở module domain; ở đây chỉ kiểm tra vài con số tiêu biểu hiện ra đúng.
import { expect, test, type Page } from '@playwright/test'
import {
  createGroupViaForm,
  currentMonthInVietnam,
  fundBalance,
  monthText,
  openRoster,
  openShortcut,
  openGroups,
  openTab,
  shuttleStock,
  signIn,
} from './support/app.ts'
import { createGoogleAccount, listRecords, seedGroup, uniqueUser } from './support/emulators.ts'

const shareLine = (page: Page, name: string) =>
  page.getByRole('list', { name: 'Phần chia từng người' }).getByRole('listitem', { name, exact: true })

test.describe('smoke', () => {
  test('luồng chính chỉ bằng giao diện: tạo Nhóm, Người chơi, nhập cầu, Buổi chơi có Khách, Chốt cầu, Khách trả → Tổng quan đúng', async ({
    page,
  }) => {
    const month = currentMonthInVietnam()

    // Đăng nhập lần đầu: chưa có Nhóm nào nên vào thẳng màn hình tạo Nhóm.
    await page.goto('/')
    await signIn(page, uniqueUser())
    await expect(page.getByRole('heading', { name: 'Tạo Nhóm đầu tiên' })).toBeVisible()

    // Tạo Nhóm và Mở sổ đầu tháng này: Số dư 1.000.000đ, 12 quả trị giá 240.000đ (Giá bình quân 20.000đ/quả).
    await createGroupViaForm(page, {
      name: 'Cầu lông tối thứ Ba',
      opening: { date: `${month}-01`, balance: 1_000_000, shuttleCount: 12, shuttleValue: 240_000 },
    })
    await expect(fundBalance(page)).toHaveText('1.000.000đ')

    // Thêm Người chơi An làm Thành viên cố định, Kỳ thành viên bắt đầu từ tháng này (mặc định là tháng sau).
    await openRoster(page)
    await page.getByRole('button', { name: 'Thêm Thành viên cố định' }).click()
    const memberSheet = page.getByRole('dialog', { name: 'Thêm Thành viên cố định' })
    await memberSheet.getByRole('button', { name: 'Tháng trước' }).click()
    await memberSheet.getByLabel('Tên Người chơi').fill('An')
    await memberSheet.getByRole('button', { name: /Thêm “An”/ }).click()
    await memberSheet.getByRole('button', { name: 'Thêm 1 người' }).click()
    await expect(memberSheet).toBeHidden()
    await expect(page.getByRole('list', { name: 'Thành viên cố định' }).getByRole('listitem').filter({ hasText: 'An' })).toContainText(
      `Từ ${monthText(month)}`,
    )
    await page.getByRole('button', { name: 'Quay lại' }).click()

    // Ghi Lần nhập cầu hôm nay: 1 Ống cầu (12 quả) giá 300.000đ.
    await openTab(page, 'Kho cầu')
    await page.getByRole('button', { name: 'Nhập cầu' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Nhập cầu' })).toBeVisible()
    await page.getByLabel('Giá 1 Ống cầu').fill('300000')
    await expect(page.getByLabel('Tổng tiền')).toHaveValue('300.000')
    await page.getByRole('button', { name: 'Lưu' }).click()
    // 12 + 12 = 24 quả; Giá bình quân (240.000 + 300.000) / 24 = 22.500đ/quả.
    await expect(shuttleStock(page).count).toHaveText('24 quả')
    await expect(shuttleStock(page).summary).toHaveText('2 ống · Giá bình quân 22.500đ/quả')

    // Tạo Buổi chơi hôm nay: Tiền sân 200.000đ, An (Thành viên cố định, có mặt mặc định) và Khách mới Bình.
    await openTab(page, 'Buổi chơi')
    await page.getByRole('button', { name: 'Thêm Buổi chơi' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Thêm Buổi chơi' })).toBeVisible()
    await page.getByLabel('Tiền sân').fill('200000')
    await page.getByRole('button', { name: 'Thêm Khách' }).click()
    const guestSheet = page.getByRole('dialog', { name: 'Thêm Khách' })
    await guestSheet.getByLabel('Tên Khách').fill('Bình')
    await guestSheet.getByRole('button', { name: /Thêm “Bình”/ }).click()
    await guestSheet.getByRole('button', { name: 'Thêm 1 người' }).click()
    await expect(guestSheet).toBeHidden()
    await expect(page.getByRole('list', { name: 'Người tham gia' }).getByRole('listitem')).toHaveCount(2)
    await page.getByRole('button', { name: 'Lưu', exact: true }).click()

    // Chốt cầu 4 quả theo Giá bình quân 22.500đ: (200.000 + 4 × 22.500) / 2 người = 145.000đ mỗi người.
    await page.getByRole('button', { name: 'Chốt cầu' }).click()
    const settleSheet = page.getByRole('dialog', { name: 'Chốt cầu' })
    await settleSheet.getByLabel('Số quả cầu đã dùng').fill('4')
    await expect(settleSheet.getByTestId('settle-share')).toHaveText('145.000đ')
    await settleSheet.getByRole('button', { name: 'Chốt 4 quả' }).click()
    await expect(settleSheet).toBeHidden()
    await expect(page.getByTestId('session-share')).toHaveText('145.000đ')

    // Khách Bình đã trả Phần chia.
    await expect(shareLine(page, 'Bình')).toContainText('Chưa trả')
    await shareLine(page, 'Bình').getByRole('button', { name: 'Bình: Đã trả' }).click()
    await expect(shareLine(page, 'Bình').getByRole('button', { name: 'Bình: Đã trả' })).toHaveAttribute('aria-pressed', 'true')

    // Tổng quan. Số dư = 1.000.000 (Mở sổ) − 300.000 (Lần nhập cầu) − 200.000 (Tiền sân của Buổi chơi)
    // + 145.000 (Bình trả) = 645.000đ. Tiền cầu không trừ Quỹ lần nữa: đã chi lúc nhập cầu.
    // Kho cầu = 24 − 4 = 20 quả (1 ống + 8 quả); Giá bình quân không đổi khi dùng cầu: 22.500đ/quả.
    const expectOverview = async () => {
      await expect(fundBalance(page)).toHaveText('645.000đ')
      await expect(page.getByTestId('overview-shuttle-count')).toHaveText('20 quả')
      await expect(page.getByTestId('overview-average-cost')).toHaveText('22.500đ/quả')
      await expect(page.getByRole('region', { name: 'Kho cầu' })).toContainText('1 ống + 8 quả')
    }
    await page.getByRole('button', { name: 'Quay lại' }).click()
    await openTab(page, 'Tổng quan')
    await expectOverview()

    // Tải lại trang: mọi thứ đã lưu, Tổng quan vẫn đúng.
    await page.reload()
    await expectOverview()
  })

  test('người dùng khác đăng nhập không thấy Nhóm của người đầu', async ({ page }) => {
    // Nhóm của người đầu (chuẩn bị qua REST, vì luồng tạo Nhóm bằng giao diện đã có ở test trên).
    const owner = uniqueUser()
    const ownerGroupId = await seedGroup(await createGoogleAccount(owner), {
      name: 'Nhóm riêng của người đầu',
      opening: { date: '2026-01-01', balance: 777_000, shuttleCount: 0, shuttleValue: 0 },
    })
    // Người thứ hai có Nhóm của riêng mình.
    const other = uniqueUser('nguoi-khac')
    await seedGroup(await createGoogleAccount(other), {
      name: 'Nhóm của người thứ hai',
      opening: { date: '2026-01-01', balance: 100_000, shuttleCount: 0, shuttleValue: 0 },
    })

    // Người thứ hai mở thẳng link Nhóm của người đầu: không mở được, không lộ dữ liệu.
    await page.goto(`/groups/${ownerGroupId}`)
    await signIn(page, other)
    await expect(page.getByRole('heading', { name: 'Không mở được Nhóm' })).toBeVisible()
    await expect(page.getByText('Nhóm riêng của người đầu')).toHaveCount(0)
    await expect(page.getByText('777.000đ')).toHaveCount(0)

    // Danh sách Nhóm chỉ có Nhóm của chính người thứ hai.
    const groups = page.getByRole('list', { name: 'Các Nhóm' }).getByRole('listitem')
    await expect(groups).toHaveCount(1)
    await expect(groups).toContainText('Nhóm của người thứ hai')
    await groups.getByRole('button').click()
    await expect(fundBalance(page)).toHaveText('100.000đ')
    await openGroups(page)
    await expect(page.getByRole('list', { name: 'Các Nhóm' }).getByRole('listitem')).toHaveCount(1)
    await expect(page.getByRole('list', { name: 'Các Nhóm' })).not.toContainText('Nhóm riêng của người đầu')
  })

  test('ghi Giao dịch khác khi mất mạng: hiện ngay trên giao diện, có mạng lại thì lên server', async ({ page, context }) => {
    const month = currentMonthInVietnam()
    const user = uniqueUser()
    const groupId = await seedGroup(await createGoogleAccount(user), {
      name: 'Cầu lông tối thứ Bảy',
      opening: { date: `${month}-01`, balance: 500_000, shuttleCount: 0, shuttleValue: 0 },
    })

    await page.goto('/')
    await signIn(page, user)
    await expect(fundBalance(page)).toHaveText('500.000đ')

    // Mất mạng sau khi app đã tải xong Nhóm.
    await context.setOffline(true)
    await openShortcut(page, 'Giao dịch', 'Giao dịch khác')
    await page.getByRole('button', { name: 'Ghi thu hoặc chi' }).click()
    await page.getByLabel('Mô tả').fill('Mua lưới')
    await page.getByLabel('Số tiền').fill('120000')
    await page.getByRole('button', { name: 'Lưu' }).click()

    // Bản ghi hiện ngay dù chưa lên server; Số dư tính lại: 500.000 − 120.000 = 380.000đ.
    await expect(page.getByRole('list', { name: 'Giao dịch khác' }).getByRole('listitem', { name: 'Mua lưới' })).toContainText('−120.000đ')
    await page.getByRole('button', { name: 'Quay lại' }).click()
    await openTab(page, 'Tổng quan')
    await expect(fundBalance(page)).toHaveText('380.000đ')
    expect(await listRecords(groupId, 'otherTransactions')).toHaveLength(0)

    // Có mạng lại: bản ghi được đồng bộ lên server (đọc thẳng Firestore emulator).
    await context.setOffline(false)
    await expect
      .poll(async () => (await listRecords(groupId, 'otherTransactions')).map((r) => r.fields), { timeout: 30_000 })
      .toEqual([expect.objectContaining({ description: 'Mua lưới', direction: 'expense', amount: 120_000 })])
    await expect(fundBalance(page)).toHaveText('380.000đ')
  })
})
