// Xoá Nhóm (xoá mềm) và Khôi phục (issue #47).
import { expect, test } from '@playwright/test'
import { dateText, fundBalance, openFeatures, openGroups, openRoster, openTab, signIn, todayInVietnam } from './support/app.ts'
import {
  createGoogleAccount,
  markGroupDeleted,
  readGroup,
  seedGroup,
  seedOtherTransaction,
  seedPlayer,
  uniqueUser,
} from './support/emulators.ts'

const toiThuBa = {
  name: 'Cầu lông tối thứ Ba',
  opening: { date: '2026-01-01', balance: 500_000, shuttleCount: 0, shuttleValue: 0 },
}
const sangChuNhat = {
  name: 'Nhóm sáng Chủ nhật',
  opening: { date: '2026-02-01', balance: 1_200_000, shuttleCount: 0, shuttleValue: 0 },
}

const groupButton = (name: string) => ({ name: `Nhóm: ${name}. Chuyển Nhóm` })

/** Trang Tính năng → Xoá Nhóm → xác nhận. */
async function deleteCurrentGroup(page: import('@playwright/test').Page, name: string) {
  await openFeatures(page)
  await page.getByRole('button', { name: /^Xoá Nhóm/ }).click()
  const sheet = page.getByRole('dialog', { name: `Xoá Nhóm ${name}?` })
  await expect(sheet).toContainText('Nhóm sẽ ẩn khỏi mọi danh sách. Dữ liệu được giữ nguyên; Khôi phục được ở màn Các Nhóm, mục Đã xoá.')
  await sheet.getByRole('button', { name: 'Xoá Nhóm' }).click()
}

test('Xoá Nhóm thì Nhóm biến khỏi danh sách và app chuyển sang Nhóm khác; Khôi phục thì Nhóm quay lại đủ dữ liệu', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const deletedId = await seedGroup(uid, toiThuBa)
  await seedPlayer(deletedId, 'An')
  await seedOtherTransaction(deletedId, { date: '2026-01-05', direction: 'income', description: 'Tài trợ', amount: 100_000 })
  const otherId = await seedGroup(uid, sangChuNhat)

  await page.goto(`/groups/${deletedId}`)
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('600.000đ')

  // Dòng Xoá Nhóm nằm cuối trang Tính năng, ngoài danh sách ghim được.
  await openFeatures(page)
  await expect(page.getByRole('button', { name: /^Xoá Nhóm/ })).toContainText('Ẩn Nhóm khỏi mọi danh sách, Khôi phục được ở màn Các Nhóm')
  await expect(page.getByRole('button', { name: 'Ghim Xoá Nhóm lên Tổng quan' })).toHaveCount(0)
  // Huỷ thì không xoá gì.
  await page.getByRole('button', { name: /^Xoá Nhóm/ }).click()
  await page.getByRole('dialog', { name: `Xoá Nhóm ${toiThuBa.name}?` }).getByRole('button', { name: 'Huỷ' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  await page.getByRole('button', { name: 'Quay lại' }).click()

  await deleteCurrentGroup(page, toiThuBa.name)
  await expect(page).toHaveURL(new RegExp(`/groups/${otherId}$`))
  await expect(page.getByText(`Đã xoá ${toiThuBa.name}`)).toBeVisible()
  await expect(fundBalance(page)).toHaveText('1.200.000đ')
  await expect.poll(async () => typeof (await readGroup(deletedId)).deletedAt).toBe('string')

  // Biến khỏi sheet Chọn Nhóm và số Nhóm ở tab Thêm.
  await page.getByRole('button', groupButton(sangChuNhat.name)).click()
  const sheet = page.getByRole('dialog', { name: 'Chọn Nhóm' })
  await expect(sheet.getByRole('list', { name: 'Các Nhóm' }).getByRole('listitem')).toHaveCount(1)
  await expect(sheet).not.toContainText(toiThuBa.name)
  await sheet.getByRole('button', { name: 'Đóng' }).click()
  await openTab(page, 'Thêm')
  await expect(page.getByRole('button', { name: /^Các Nhóm/ })).toContainText('1 Nhóm · đang xem')

  // Mở lại app thì vào Nhóm còn lại (Nhóm mở lần cuối không trỏ vào Nhóm đã xoá).
  await page.goto('/')
  await expect(page).toHaveURL(new RegExp(`/groups/${otherId}$`))

  // Màn Các Nhóm, mục Đã xoá: dòng có ngày xoá và nút Khôi phục, bấm dòng không mở Nhóm.
  await openGroups(page)
  const list = page.getByRole('list', { name: 'Các Nhóm' })
  await expect(list.getByRole('listitem')).toHaveCount(1)
  await page.getByRole('button', { name: 'Đã xoá (1)' }).click()
  const row = list.getByRole('listitem', { name: toiThuBa.name })
  await expect(row).toContainText(`Mở sổ 01/01/2026 · Xoá ngày ${dateText(todayInVietnam())}`)
  await row.getByText(toiThuBa.name).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Các Nhóm' })).toBeVisible()
  // Ô tìm dùng được ở mục Đã xoá.
  await page.getByLabel('Tìm tên Nhóm').fill('không có')
  await expect(list.getByRole('listitem')).toHaveCount(0)
  await page.getByLabel('Tìm tên Nhóm').fill('tối thứ')
  await expect(list.getByRole('listitem')).toHaveCount(1)

  await row.getByRole('button', { name: 'Khôi phục' }).click()
  await expect(page.getByText(`Đã khôi phục ${toiThuBa.name}`)).toBeVisible()
  // Hết Nhóm đã xoá: bộ lọc biến mất, Nhóm quay lại danh sách đang dùng.
  await expect(page.getByRole('button', { name: /^Đã xoá/ })).toHaveCount(0)
  await expect.poll(async () => 'deletedAt' in (await readGroup(deletedId))).toBe(false)
  await page.getByLabel('Tìm tên Nhóm').fill('')
  await list.getByRole('button', { name: new RegExp(toiThuBa.name) }).click()
  await expect(page.getByText(`Đã chuyển sang ${toiThuBa.name}`)).toBeVisible()

  // Đủ dữ liệu: Số dư (có Giao dịch khác) và Danh bạ.
  await expect(fundBalance(page)).toHaveText('600.000đ')
  await openRoster(page)
  await expect(page.getByRole('button', { name: /^An/ })).toBeVisible()
})

test('xoá Nhóm duy nhất thì về màn bắt đầu, Khôi phục được ngay ở đó', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, toiThuBa)
  await seedPlayer(groupId, 'An')

  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('500.000đ')

  await deleteCurrentGroup(page, toiThuBa.name)
  await expect(page.getByRole('heading', { level: 1, name: 'Nhóm của bạn' })).toBeVisible()
  await expect(page.getByText(`Đã xoá ${toiThuBa.name}`)).toBeVisible()
  // Tải lại khi server đã nhận Xoá Nhóm (tải lại ngay thì lần ghi có thể chưa kịp lưu).
  await expect.poll(async () => typeof (await readGroup(groupId)).deletedAt).toBe('string')
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1, name: 'Nhóm của bạn' })).toBeVisible()
  await expect(page.getByText('Bạn chưa vào Nhóm nào.')).toBeVisible()

  const deleted = page.getByRole('list', { name: 'Nhóm đã xoá' })
  await deleted.getByRole('listitem', { name: toiThuBa.name }).getByRole('button', { name: 'Khôi phục' }).click()
  await expect(page.getByText(`Đã khôi phục ${toiThuBa.name}`)).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/groups/${groupId}$`))
  await expect(fundBalance(page)).toHaveText('500.000đ')
  await openRoster(page)
  await expect(page.getByRole('button', { name: /^An/ })).toBeVisible()
})

test('mở link Nhóm đã xoá (hoặc Nhóm mở lần cuối vừa bị xoá ở máy khác) thì về màn bắt đầu kèm thông báo', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const otherId = await seedGroup(uid, sangChuNhat)
  const deletedId = await seedGroup(uid, { ...toiThuBa, deletedAt: new Date('2026-03-01T03:00:00Z') })

  await page.goto(`/groups/${deletedId}/sessions`)
  await signIn(page, user)
  await expect(page.getByText('Nhóm này đã bị xoá')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/groups/${otherId}$`))
  await expect(fundBalance(page)).toHaveText('1.200.000đ')

  // Mục Đã xoá có ngày xoá đã ghi.
  await openGroups(page)
  await page.getByRole('button', { name: 'Đã xoá (1)' }).click()
  await expect(page.getByRole('list', { name: 'Các Nhóm' }).getByRole('listitem', { name: toiThuBa.name })).toContainText(
    'Xoá ngày 01/03/2026',
  )

  // Nhóm mở lần cuối bị xoá từ máy khác khi app đang đóng: mở lại app thì về Nhóm đang dùng kèm thông báo.
  const thirdId = await seedGroup(uid, { name: 'Đội cầu công ty', opening: sangChuNhat.opening })
  await page.goto(`/groups/${thirdId}`)
  await expect(page.getByRole('button', groupButton('Đội cầu công ty'))).toBeVisible()
  await page.goto('about:blank')
  await markGroupDeleted(thirdId)
  await page.goto('/')
  await expect(page.getByText('Nhóm này đã bị xoá')).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/groups/${otherId}$`))
  await page.goto('/')
  await expect(page).toHaveURL(new RegExp(`/groups/${otherId}$`))
  await expect(page.getByText('Nhóm này đã bị xoá')).toHaveCount(0)
})
