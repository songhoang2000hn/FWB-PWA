import { expect, test, type Page } from '@playwright/test'
import { currentMonthInVietnam, fundBalance, monthText, nextMonthOf, openRoster, signIn } from './support/app.ts'
import {
  createGoogleAccount,
  seedGroup,
  seedMembership,
  seedMonthlyFee,
  seedPlayer,
  seedSession,
  uniqueUser,
} from './support/emulators.ts'

const nhom = {
  name: 'Cầu lông tối thứ Ba',
  opening: { date: '2026-01-01', balance: 500_000, shuttleCount: 0, shuttleValue: 0 },
}

async function seedUserWithGroup() {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, nhom)
  return { user, groupId }
}

const membersList = (page: Page) => page.getByRole('list', { name: 'Thành viên cố định' })
const othersList = (page: Page) => page.getByRole('list', { name: 'Người chơi khác' })

test('Danh bạ: thêm Người chơi, thêm Thành viên cố định, sửa tên, xoá, Rời nhóm và Huỷ Rời nhóm', async ({ page }) => {
  const { user } = await seedUserWithGroup()
  const month = currentMonthInVietnam()
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('500.000đ')
  await openRoster(page)

  // Thêm Người chơi (Khách).
  await page.getByRole('button', { name: 'Thêm Người chơi' }).click()
  let sheet = page.getByRole('dialog', { name: 'Thêm Người chơi' })
  await sheet.getByLabel('Tên', { exact: true }).fill('Minh')
  await sheet.getByLabel('Ghi chú (tuỳ chọn)').fill('bạn của Hiếu')
  await sheet.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(sheet).toBeHidden()
  await expect(othersList(page).getByRole('listitem').filter({ hasText: 'Minh' })).toContainText('bạn của Hiếu')

  // Không thêm được tên trùng.
  await page.getByRole('button', { name: 'Thêm Người chơi' }).click()
  sheet = page.getByRole('dialog', { name: 'Thêm Người chơi' })
  await sheet.getByLabel('Tên', { exact: true }).fill(' minh ')
  await sheet.getByRole('button', { name: 'Thêm', exact: true }).click()
  await expect(sheet.getByRole('alert')).toContainText('Danh bạ đã có Người chơi tên này')
  await sheet.getByRole('button', { name: 'Huỷ' }).click()

  // Thêm Thành viên cố định là người mới, bắt đầu từ tháng này (mặc định là tháng sau).
  await page.getByRole('button', { name: 'Thêm Thành viên cố định' }).click()
  sheet = page.getByRole('dialog', { name: 'Thêm Thành viên cố định' })
  await expect(sheet.getByLabel('Bắt đầu Kỳ thành viên từ')).toHaveText(`T${monthText(nextMonthOf(month)).slice(1)}`)
  await sheet.getByRole('button', { name: 'Tháng trước' }).click()
  // Không chọn được tháng bắt đầu trong quá khứ: lùi tới tháng này thì nút Tháng trước bị khoá.
  await expect(sheet.getByRole('button', { name: 'Tháng trước' })).toBeDisabled()
  await sheet.getByLabel('Tên Người chơi').fill('Văn Hoàng')
  await sheet.getByRole('button', { name: /Thêm “Văn Hoàng”/ }).click()
  await sheet.getByRole('button', { name: 'Thêm 1 người' }).click()
  await expect(sheet).toBeHidden()
  await expect(membersList(page).getByRole('listitem').filter({ hasText: 'Văn Hoàng' })).toContainText(`Từ ${monthText(month)}`)

  // Sửa tên Người chơi.
  await othersList(page).getByRole('button', { name: /^Minh/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Minh' })).toBeVisible()
  await page.getByRole('button', { name: 'Sửa tên Người chơi' }).click()
  sheet = page.getByRole('dialog', { name: 'Sửa Người chơi' })
  await sheet.getByLabel('Tên', { exact: true }).fill('Minh Tú')
  await sheet.getByRole('button', { name: 'Lưu' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Minh Tú' })).toBeVisible()
  await expect(page.getByTestId('player-debt')).toHaveText('Không nợ Quỹ.')

  // Người chơi chưa có trong bản ghi nào thì xoá được (có xác nhận).
  await page.getByRole('button', { name: 'Xoá Người chơi' }).click()
  await page.getByRole('dialog', { name: 'Xoá Minh Tú?' }).getByRole('button', { name: 'Xoá' }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Danh bạ' })).toBeVisible()
  await expect(othersList(page).getByRole('listitem')).toHaveCount(0)

  // Thành viên cố định đã có Kỳ thành viên: không xoá được.
  await membersList(page).getByRole('button', { name: /^Văn Hoàng/ }).click()
  await expect(page.getByRole('button', { name: 'Xoá Người chơi' })).toHaveCount(0)
  await expect(page.getByText('Không xoá được Người chơi đã có trong Kỳ thành viên')).toBeVisible()

  // Rời nhóm từ cuối tháng này.
  await page.getByRole('button', { name: 'Rời nhóm', exact: true }).click()
  sheet = page.getByRole('dialog', { name: 'Văn Hoàng' })
  await expect(sheet.getByLabel('Tháng cuối cùng đóng Phí tháng')).toHaveText(`T${monthText(month).slice(1)}`)
  await sheet.getByRole('button', { name: 'Cho Rời nhóm' }).click()
  await expect(page.getByTestId('membership-status')).toHaveText(
    `Từ ${monthText(month)} đến hết ${monthText(month)}, sau đó Rời nhóm`,
  )

  // Huỷ Rời nhóm.
  await page.getByRole('button', { name: 'Huỷ Rời nhóm' }).click()
  await page.getByRole('dialog', { name: 'Văn Hoàng' }).getByRole('button', { name: 'Huỷ Rời nhóm' }).click()
  await expect(page.getByTestId('membership-status')).toHaveText(`Từ ${monthText(month)}`)

  // Rời nhóm cũng làm được từ Danh bạ (nút thao tác của dòng).
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await page.getByRole('button', { name: 'Thao tác với Văn Hoàng' }).click()
  await page.getByRole('dialog', { name: 'Văn Hoàng' }).getByRole('button', { name: 'Cho Rời nhóm' }).click()
  await expect(membersList(page).getByRole('listitem').filter({ hasText: 'Văn Hoàng' })).toContainText('sau đó Rời nhóm')

  // Tải lại vẫn đúng.
  await page.reload()
  await expect(membersList(page).getByRole('listitem').filter({ hasText: 'Văn Hoàng' })).toContainText('sau đó Rời nhóm')
})

test('Chi tiết Người chơi: lịch sử, Công nợ, bắt đầu lại Kỳ thành viên, chặn chồng lấn', async ({ page }) => {
  const { user, groupId } = await seedUserWithGroup()
  const month = currentMonthInVietnam()
  const an = await seedPlayer(groupId, 'An')
  const binh = await seedPlayer(groupId, 'Bình')
  await seedMembership(groupId, an, '2026-01', '2026-03')
  await seedMonthlyFee(groupId, '2026-01', 100_000, { [an]: '2026-01-10' })
  // Khách ở Buổi chơi đã Chốt cầu, chưa trả: Phần chia 200.000đ / 2 = 100.000đ.
  await seedSession(groupId, {
    date: '2026-04-07',
    playTime: { start: '19:00', end: '21:00' },
    courtFee: 200_000,
    shuttlesUsed: 0,
    participants: [{ playerId: an }, { playerId: binh }],
  })

  await page.goto('/')
  await signIn(page, user)
  await openRoster(page)

  // An đã Rời nhóm nên nằm ở nhóm Người chơi khác.
  await expect(othersList(page).getByRole('listitem').filter({ hasText: 'An' })).toContainText('Đã Rời nhóm sau tháng 3/2026')
  await othersList(page).getByRole('button', { name: /^An/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'An' })).toBeVisible()

  // Công nợ: Phí tháng 2 và 3 (theo mức tháng 1) + Phần chia Buổi chơi khi là Khách.
  await expect(page.getByTestId('player-debt')).toHaveText('300.000đ')
  const debt = page.getByRole('region', { name: 'Công nợ hiện tại' })
  await expect(debt).toContainText('Phí tháng 2/2026')
  await expect(debt).toContainText('Phí tháng 3/2026')
  await expect(debt).toContainText('Phần chia Buổi chơi 07/04 · 19:00–21:00')

  await expect(page.getByRole('list', { name: 'Kỳ thành viên' })).toContainText('Từ tháng 1/2026 đến hết tháng 3/2026')
  const sessions = page.getByRole('list', { name: 'Buổi chơi đã tham gia' })
  await expect(sessions.getByRole('listitem')).toHaveCount(1)
  // Ngày kèm Giờ chơi như danh sách Buổi chơi; Buổi chơi khác năm nay thì ghi cả năm.
  await expect(sessions).toContainText(/07\/04(\/2026)? · 19:00–21:00/)
  await expect(sessions).toContainText('Khách')
  await expect(sessions).toContainText('100.000đ')
  await expect(sessions).toContainText('Chưa trả')
  const fees = page.getByRole('list', { name: 'Phí tháng đã đóng' })
  await expect(fees).toContainText('Tháng 1/2026')
  await expect(fees).toContainText('Đóng ngày 10/01/2026')
  await expect(fees).toContainText('100.000đ')
  await expect(page.getByRole('button', { name: 'Xoá Người chơi' })).toHaveCount(0)

  // Bắt đầu lại Kỳ thành viên mới, mặc định từ tháng sau.
  await page.getByRole('button', { name: 'Bắt đầu Kỳ thành viên' }).click()
  let sheet = page.getByRole('dialog', { name: 'Bắt đầu Kỳ thành viên' })
  await sheet.getByRole('button', { name: 'Bắt đầu' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByTestId('membership-status')).toHaveText(`Là Thành viên cố định từ ${monthText(nextMonthOf(month))}`)
  await expect(page.getByRole('list', { name: 'Kỳ thành viên' }).getByRole('listitem')).toHaveCount(2)

  // Không cho Kỳ thành viên cũ chồng lên Kỳ thành viên mới.
  await page.getByRole('button', { name: /Từ tháng 1\/2026 đến hết tháng 3\/2026/ }).click()
  sheet = page.getByRole('dialog', { name: 'Sửa Kỳ thành viên' })
  await sheet.getByRole('button', { name: 'Chưa Rời nhóm' }).click()
  await expect(sheet.getByRole('alert')).toContainText('Chồng lên Kỳ thành viên khác')
  await expect(sheet.getByRole('button', { name: 'Lưu' })).toBeDisabled()
  await sheet.getByRole('button', { name: 'Huỷ' }).click()

  // Huỷ thêm Thành viên cố định sắp vào: Kỳ thành viên mới bị xoá, lịch sử cũ giữ nguyên.
  await page.getByRole('button', { name: 'Huỷ thêm Thành viên cố định' }).click()
  await page.getByRole('dialog', { name: 'An' }).getByRole('button', { name: 'Huỷ thêm Thành viên cố định' }).click()
  await expect(page.getByTestId('membership-status')).toHaveText('Đã Rời nhóm sau tháng 3/2026')
  await expect(page.getByRole('list', { name: 'Kỳ thành viên' }).getByRole('listitem')).toHaveCount(1)
})

test('Danh bạ dài hiện dần 20 người mỗi lần khi cuộn, đổi ô tìm thì bắt đầu lại', async ({ page }) => {
  const { user, groupId } = await seedUserWithGroup()
  const names = Array.from({ length: 45 }, (_, i) => `Khách ${String(i + 1).padStart(2, '0')}`)
  await Promise.all(names.map((name) => seedPlayer(groupId, name)))
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('500.000đ')
  await openRoster(page)

  const rows = othersList(page).getByRole('listitem')
  const loader = page.getByTestId('more-loader')
  await expect(page.getByRole('heading', { name: 'Người chơi khác (45)' })).toBeVisible()
  await expect(rows).toHaveCount(20)
  await expect(rows.last()).toContainText('Khách 20')

  // Cuộn tới cuối danh sách thì hiện thêm 20 người, rồi phần còn lại.
  await loader.scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(40)
  await loader.scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(45)
  await expect(rows.last()).toContainText('Khách 45')
  await expect(loader).toHaveCount(0)

  // Đổi ô tìm: bắt đầu lại từ 20 dòng đầu của kết quả.
  await page.getByLabel('Tìm Người chơi').fill('Khách')
  await expect(rows).toHaveCount(20)
  await expect(loader).toBeVisible()
})
