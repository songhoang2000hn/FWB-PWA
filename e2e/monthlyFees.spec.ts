import { expect, test } from '@playwright/test'
import {
  currentMonthInVietnam,
  dateText,
  fundBalance,
  monthText,
  monthlyFeeRow,
  nextMonthOf,
  openTab,
  previousMonthOf,
  signIn,
  todayInVietnam,
} from './support/app.ts'
import { createGoogleAccount, seedGroup, seedMembership, seedMonthlyFee, seedPlayer, uniqueUser } from './support/emulators.ts'

async function seedUserWithGroup(openingMonth: string) {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, {
    name: 'Cầu lông tối thứ Năm',
    opening: { date: `${openingMonth}-01`, balance: 1_000_000, shuttleCount: 0, shuttleValue: 0 },
  })
  return { user, groupId }
}

const capitalized = (text: string) => text[0]!.toUpperCase() + text.slice(1)

test('Phí tháng: mức mặc định theo tháng trước, đánh dấu đã đóng, sửa ngày đóng, bỏ đánh dấu, sửa mức tháng cũ', async ({ page }) => {
  const month = currentMonthInVietnam()
  const prev = previousMonthOf(month)
  const today = todayInVietnam()
  const { user, groupId } = await seedUserWithGroup(prev)
  const an = await seedPlayer(groupId, 'An')
  const binh = await seedPlayer(groupId, 'Bình')
  const chi = await seedPlayer(groupId, 'Chi')
  await seedMembership(groupId, an, prev)
  await seedMembership(groupId, binh, prev)
  // Chi vào từ tháng này và Rời nhóm sau tháng này.
  await seedMembership(groupId, chi, month, month)
  await seedMonthlyFee(groupId, prev, 300_000, { [an]: `${prev}-05` })

  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('1.300.000đ')
  await openTab(page, 'Phí tháng')
  await expect(page.getByRole('heading', { level: 1, name: 'Phí tháng' })).toBeVisible()

  // Tháng hiện tại: mức lấy theo tháng trước; ba Thành viên cố định chưa đóng.
  await expect(page.getByLabel('Tháng', { exact: true })).toHaveText(capitalized(monthText(month)))
  await expect(page.getByLabel('Mức Phí tháng này')).toHaveValue('300.000')
  await expect(page.getByText('Mặc định theo mức của tháng trước')).toBeVisible()
  await expect(page.getByRole('list', { name: 'Thành viên cố định trong tháng' }).getByRole('listitem')).toHaveCount(3)
  await expect(monthlyFeeRow(page, 'Chi')).toContainText(`Rời nhóm sau ${monthText(month)}`)
  const summary = page.getByTestId('monthly-fee-summary')
  await expect(summary).toHaveText('0/3 người đã đóng · đã thu 0đ · còn nợ 900.000đ')

  // Đánh dấu An đã đóng: ngày đóng mặc định hôm nay.
  await monthlyFeeRow(page, 'An').getByRole('button', { name: 'An: đã đóng' }).click()
  await expect(monthlyFeeRow(page, 'An')).toContainText(`Đóng ngày ${dateText(today)}`)
  await expect(summary).toHaveText('1/3 người đã đóng · đã thu 300.000đ · còn nợ 600.000đ')

  // Sửa ngày đóng.
  await monthlyFeeRow(page, 'An').getByRole('button', { name: 'Thao tác với An' }).click()
  const sheet = page.getByRole('dialog', { name: /^An · Phí tháng/ })
  await expect(sheet.getByLabel('Ngày đóng')).toHaveValue(today)
  await sheet.getByLabel('Ngày đóng').fill(`${prev}-28`)
  await sheet.getByRole('button', { name: 'Lưu ngày đóng' }).click()
  await expect(sheet).toBeHidden()
  await expect(monthlyFeeRow(page, 'An')).toContainText(`Đóng ngày ${dateText(`${prev}-28`)}`)

  // Bỏ đánh dấu (bấm nhầm).
  await monthlyFeeRow(page, 'An').getByRole('button', { name: 'An: đã đóng' }).click()
  await expect(monthlyFeeRow(page, 'An')).toContainText('Chưa đóng')
  await expect(summary).toHaveText('0/3 người đã đóng · đã thu 0đ · còn nợ 900.000đ')

  // Đặt mức riêng cho tháng này, rồi quay lại dùng mức tháng trước.
  await page.getByLabel('Mức Phí tháng này').fill('350000')
  await page.getByRole('button', { name: 'Lưu mức Phí tháng' }).click()
  await expect(page.getByText('Mức đặt riêng cho tháng này')).toBeVisible()
  await expect(summary).toHaveText('0/3 người đã đóng · đã thu 0đ · còn nợ 1.050.000đ')
  await page.getByRole('button', { name: 'Dùng mức tháng trước (300.000đ)' }).click()
  await expect(page.getByLabel('Mức Phí tháng này')).toHaveValue('300.000')
  await expect(page.getByText('Mặc định theo mức của tháng trước')).toBeVisible()

  // Tháng trước (tháng Mở sổ): không đi lùi hơn được; sửa mức tháng cũ thì Số dư tự tính lại.
  await page.getByRole('button', { name: 'Tháng trước' }).click()
  await expect(page.getByLabel('Tháng', { exact: true })).toHaveText(capitalized(monthText(prev)))
  await expect(page.getByRole('button', { name: 'Tháng trước' })).toBeDisabled()
  await expect(page.getByRole('list', { name: 'Thành viên cố định trong tháng' }).getByRole('listitem')).toHaveCount(2)
  await expect(monthlyFeeRow(page, 'An')).toContainText(`Đóng ngày ${dateText(`${prev}-05`)}`)
  await page.getByLabel('Mức Phí tháng này').fill('320000')
  await page.getByRole('button', { name: 'Lưu mức Phí tháng' }).click()
  await expect(page.getByTestId('monthly-fee-summary')).toHaveText('1/2 người đã đóng · đã thu 320.000đ · còn nợ 320.000đ')

  // Đi tới được tháng sau để thu trước, không xa hơn.
  await page.getByRole('button', { name: 'Tháng sau' }).click()
  await expect(page.getByLabel('Mức Phí tháng này')).toHaveValue('320.000')
  await page.getByRole('button', { name: 'Tháng sau' }).click()
  await expect(page.getByLabel('Tháng', { exact: true })).toHaveText(capitalized(monthText(nextMonthOf(month))))
  await expect(page.getByRole('button', { name: 'Tháng sau' })).toBeDisabled()
  // Chi đã Rời nhóm nên không còn trong danh sách tháng sau.
  await expect(page.getByRole('list', { name: 'Thành viên cố định trong tháng' }).getByRole('listitem')).toHaveCount(2)

  await openTab(page, 'Tổng quan')
  await expect(fundBalance(page)).toHaveText('1.320.000đ')
})

test('Phí tháng: tháng chưa có mức, người không phải Thành viên cố định đã đánh dấu đóng, mở chi tiết Người chơi', async ({ page }) => {
  const month = currentMonthInVietnam()
  const today = todayInVietnam()
  const { user, groupId } = await seedUserWithGroup(month)
  const an = await seedPlayer(groupId, 'An')
  const dung = await seedPlayer(groupId, 'Dũng')
  await seedMembership(groupId, an, month)
  // Dũng không phải Thành viên cố định nhưng bị đánh dấu đã đóng, khi tháng chưa có mức.
  await seedMonthlyFee(groupId, month, null, { [dung]: today })

  await page.goto('/')
  await signIn(page, user)
  await openTab(page, 'Phí tháng')

  await expect(page.getByText(`${capitalized(monthText(month))} chưa có mức Phí tháng nên chưa ai nợ Phí tháng`)).toBeVisible()
  await expect(page.getByLabel('Mức Phí tháng này')).toHaveValue('')
  await expect(monthlyFeeRow(page, 'An').getByRole('button', { name: 'An: đã đóng' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Tháng trước' })).toBeDisabled()

  // Cảnh báo: Dũng đã đánh dấu đóng nhưng không phải Thành viên cố định tháng này.
  const others = page.getByRole('list', { name: 'Đã đóng nhưng không phải Thành viên cố định' })
  await expect(others.getByRole('listitem', { name: 'Dũng' })).toContainText(`Đóng ngày ${dateText(today)}`)
  await others.getByRole('button', { name: 'Bỏ đánh dấu' }).click()
  await expect(others).toBeHidden()

  // Đặt mức: An bắt đầu nợ Phí tháng và đánh dấu được.
  await page.getByLabel('Mức Phí tháng này').fill('200000')
  await page.getByRole('button', { name: 'Lưu mức Phí tháng' }).click()
  await expect(page.getByText(/chưa có mức Phí tháng nên/)).toBeHidden()
  await expect(page.getByTestId('monthly-fee-summary')).toHaveText('0/1 người đã đóng · đã thu 0đ · còn nợ 200.000đ')
  await expect(monthlyFeeRow(page, 'An').getByRole('button', { name: 'An: đã đóng' })).toBeEnabled()

  // Tên Thành viên cố định mở chi tiết Người chơi.
  await monthlyFeeRow(page, 'An').getByRole('button', { name: /^An/ }).first().click()
  await expect(page.getByRole('heading', { level: 1, name: 'An' })).toBeVisible()
  await expect(page.getByTestId('player-debt').first()).toBeVisible()
})
