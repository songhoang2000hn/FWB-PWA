// Liên kết của Thủ quỹ (issue #63): Người chơi của chính mình trong Danh bạ, icon Liên kết và tag "Bạn",
// gợi ý "Bạn là ai trong Danh bạ?" ở Nhóm cũ, nút "Đây là tôi".
import { expect, test, type Page } from '@playwright/test'
import { createGroupViaForm, fundBalance, openRoster, signIn } from './support/app.ts'
import { createGoogleAccount, listRecords, seedGroup, seedPlayer, uniqueUser } from './support/emulators.ts'

const nhom = {
  name: 'Cầu lông tối thứ Ba',
  opening: { date: '2026-01-01', balance: 500_000, shuttleCount: 0, shuttleValue: 0 },
}

/** Dòng của một Người chơi trong Danh bạ (cả hai danh sách). */
const rosterRow = (page: Page, name: string) =>
  page.getByRole('listitem').filter({ has: page.getByRole('button', { name: new RegExp(`^${name}`) }) })
const banner = (page: Page) => page.getByRole('region', { name: 'Gợi ý Liên kết' })
const linkIcon = { name: 'Đã Liên kết' } as const

/** Nhóm cũ: tạo trước khi có Liên kết, Danh bạ có An và Bình, Thủ quỹ chưa có Người chơi của mình. */
async function seedOldGroup() {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, nhom)
  await seedPlayer(groupId, 'An')
  await seedPlayer(groupId, 'Bình')
  return { user, uid, groupId }
}

test('tạo Nhóm mới thì Danh bạ có Người chơi của Thủ quỹ, kèm icon Liên kết và tag "Bạn"', async ({ page }) => {
  const user = uniqueUser()
  await page.goto('/')
  await signIn(page, user)
  await expect(page.getByRole('heading', { name: 'Tạo Nhóm đầu tiên' })).toBeVisible()

  // Ô tên trong Danh bạ điền sẵn tên Google, sửa được, bắt buộc.
  const myName = page.getByLabel('Tên của bạn trong Danh bạ')
  await expect(myName).toHaveValue(user.name)
  await myName.fill('')
  await page.getByLabel('Tên Nhóm').fill(nhom.name)
  await page.getByRole('button', { name: 'Tạo Nhóm' }).click()
  await expect(page.getByText('Nhập tên của bạn.')).toBeVisible()
  await myName.fill('Văn Hoàng')
  await createGroupViaForm(page, nhom)
  await expect(fundBalance(page)).toHaveText('500.000đ')
  // Đã có Người chơi của mình nên không có gợi ý Liên kết.
  await expect(banner(page)).toBeHidden()

  await openRoster(page)
  const row = rosterRow(page, 'Văn Hoàng')
  await expect(page.getByRole('list', { name: 'Người chơi khác' }).getByRole('listitem')).toHaveCount(1)
  await expect(row).toContainText('Khách')
  await expect(row).toContainText('Bạn')
  await expect(row.getByRole('img', linkIcon)).toBeVisible()

  // Trang Người chơi: khối Tài khoản "Tài khoản của bạn" kèm email; không xoá được Người chơi của Thủ quỹ.
  await row.getByRole('button', { name: /^Văn Hoàng/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Văn Hoàng' })).toBeVisible()
  const account = page.getByRole('region', { name: 'Khối Tài khoản' })
  await expect(account).toContainText('Tài khoản của bạn')
  await expect(account).toContainText(user.email)
  await expect(account.getByRole('button', { name: /Huỷ liên kết/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /Xoá Người chơi/ })).toBeDisabled()
  await expect(page.getByText('Không xoá được Người chơi của Thủ quỹ.')).toBeVisible()
})

test('Nhóm cũ hiện gợi ý Liên kết; chọn một Người chơi có sẵn thì gợi ý biến mất và Người chơi đó có icon', async ({ page }) => {
  const { user, uid, groupId } = await seedOldGroup()
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('500.000đ')

  await expect(banner(page)).toContainText('Bạn là ai trong Danh bạ?')
  await banner(page).getByRole('button', { name: 'Chọn trong Danh bạ' }).click()
  const sheet = page.getByRole('dialog', { name: 'Bạn là ai trong Danh bạ?' })
  await expect(sheet.getByRole('button', { name: 'Liên kết' })).toBeDisabled()
  await sheet.getByRole('radio', { name: /^An/ }).click()
  await sheet.getByRole('button', { name: 'Liên kết' }).click()
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Đã Liên kết bạn với An')).toBeVisible()
  await expect(banner(page)).toBeHidden()

  await openRoster(page)
  await expect(rosterRow(page, 'An').getByRole('img', linkIcon)).toBeVisible()
  await expect(rosterRow(page, 'An')).toContainText('Bạn')
  await expect(rosterRow(page, 'Bình').getByRole('img', linkIcon)).toHaveCount(0)
  await expect.poll(async () => (await listRecords(groupId, 'players')).filter((p) => p.fields.accountId === uid).map((p) => p.fields.name)).toEqual(['An'])
})

test('Nhóm cũ: thêm mình vào Danh bạ từ gợi ý Liên kết, tên Google sửa được', async ({ page }) => {
  const { user, uid, groupId } = await seedOldGroup()
  await page.goto('/')
  await signIn(page, user)
  await banner(page).getByRole('button', { name: 'Chọn trong Danh bạ' }).click()
  const sheet = page.getByRole('dialog', { name: 'Bạn là ai trong Danh bạ?' })
  await sheet.getByRole('radio', { name: /vào Danh bạ/ }).click()
  await expect(sheet.getByLabel('Tên của bạn trong Danh bạ')).toHaveValue(user.name)
  // Trùng tên người có sẵn thì báo lỗi, không Liên kết.
  await sheet.getByLabel('Tên của bạn trong Danh bạ').fill('an')
  await sheet.getByRole('button', { name: 'Liên kết' }).click()
  await expect(sheet.getByText('Danh bạ đã có an. Chọn ở danh sách trên.')).toBeVisible()
  await sheet.getByLabel('Tên của bạn trong Danh bạ').fill('Hoàng Thủ quỹ')
  await sheet.getByRole('button', { name: 'Liên kết' }).click()
  await expect(sheet).toBeHidden()
  await expect(banner(page)).toBeHidden()

  await openRoster(page)
  await expect(rosterRow(page, 'Hoàng Thủ quỹ').getByRole('img', linkIcon)).toBeVisible()
  await expect.poll(async () => (await listRecords(groupId, 'players')).filter((p) => p.fields.accountId === uid).map((p) => p.fields.name)).toEqual([
    'Hoàng Thủ quỹ',
  ])
})

test('Nhóm cũ: nút X ẩn gợi ý (nhớ trên máy); trang Người chơi có nút "Đây là tôi" khi chưa Liên kết', async ({ page }) => {
  const { user } = await seedOldGroup()
  await page.goto('/')
  await signIn(page, user)
  await banner(page).getByRole('button', { name: 'Ẩn gợi ý Liên kết' }).click()
  await expect(banner(page)).toBeHidden()
  await page.reload()
  await expect(fundBalance(page)).toHaveText('500.000đ')
  await expect(banner(page)).toBeHidden()

  // Tự Liên kết từ trang Người chơi.
  await openRoster(page)
  await rosterRow(page, 'Bình').getByRole('button', { name: /^Bình/ }).click()
  const account = page.getByRole('region', { name: 'Khối Tài khoản' })
  await expect(account).toContainText('Chưa có Tài khoản nào Liên kết với Bình.')
  await account.getByRole('button', { name: 'Đây là tôi' }).click()
  await expect(account).toContainText('Tài khoản của bạn')
  await expect(account).toContainText(user.email)
  await expect(page.getByRole('button', { name: /Xoá Người chơi/ })).toBeDisabled()

  // Đã có Liên kết thì Người chơi khác không còn nút "Đây là tôi".
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await rosterRow(page, 'An').getByRole('button', { name: /^An/ }).click()
  await expect(page.getByRole('region', { name: 'Khối Tài khoản' })).toContainText('Chưa có Tài khoản nào Liên kết với An.')
  await expect(page.getByRole('button', { name: 'Đây là tôi' })).toHaveCount(0)
})
