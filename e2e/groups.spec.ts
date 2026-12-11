import { expect, test } from '@playwright/test'
import { createGroupViaForm, fundBalance, openFeature, openTab, signIn } from './support/app.ts'
import { createGoogleAccount, seedGroup, uniqueUser } from './support/emulators.ts'

const toiThuBa = {
  name: 'Cầu lông tối thứ Ba',
  opening: { date: '2026-01-01', balance: 500_000, shuttleCount: 24, shuttleValue: 480_000 },
}
const sangChuNhat = {
  name: 'Nhóm sáng Chủ nhật',
  opening: { date: '2026-02-01', balance: 1_200_000, shuttleCount: 0, shuttleValue: 0 },
}

const groupButton = (name: string) => ({ name: `Nhóm: ${name}. Chuyển Nhóm` })

test('đăng nhập, tạo hai Nhóm kèm Mở sổ, chuyển qua lại, tải lại vẫn đúng Nhóm', async ({ page }) => {
  await page.goto('/')
  await signIn(page, uniqueUser())

  // Chưa có Nhóm nào: vào thẳng màn hình tạo Nhóm đầu tiên.
  await expect(page.getByRole('heading', { name: 'Tạo Nhóm đầu tiên' })).toBeVisible()
  await createGroupViaForm(page, toiThuBa)
  await expect(fundBalance(page)).toHaveText('500.000đ')
  const firstUrl = page.url()
  expect(firstUrl).toMatch(/\/groups\/[^/]+$/)

  // Tạo Nhóm thứ hai từ tab Thêm.
  await openTab(page, 'Thêm')
  await page.getByRole('button', { name: '+ Tạo Nhóm mới' }).click()
  await expect(page.getByRole('heading', { name: 'Tạo Nhóm mới' })).toBeVisible()
  await createGroupViaForm(page, sangChuNhat)
  await expect(fundBalance(page)).toHaveText('1.200.000đ')
  const secondUrl = page.url()
  expect(secondUrl).not.toBe(firstUrl)

  // Các tab đều có.
  for (const tab of ['Buổi chơi', 'Phí tháng', 'Kho cầu', 'Thêm'] as const) {
    await openTab(page, tab)
    await expect(page.getByRole('heading', { level: 1, name: tab })).toBeVisible()
  }
  await openTab(page, 'Tổng quan')

  // Chuyển Nhóm từ header Tổng quan.
  await page.getByRole('button', groupButton(sangChuNhat.name)).click()
  const sheet = page.getByRole('dialog', { name: 'Chọn Nhóm' })
  await sheet.getByRole('button', { name: new RegExp(toiThuBa.name) }).click()
  await expect(sheet).toBeHidden()
  await expect(page).toHaveURL(firstUrl)
  await expect(fundBalance(page)).toHaveText('500.000đ')

  // Tải lại trang vẫn đúng Nhóm; mở lại app từ trang gốc vào Nhóm mở lần cuối.
  await page.reload()
  await expect(page.getByRole('button', groupButton(toiThuBa.name))).toBeVisible()
  await expect(fundBalance(page)).toHaveText('500.000đ')
  await page.goto('/')
  await expect(page).toHaveURL(firstUrl)

  // Chuyển Nhóm từ tab Thêm.
  await openTab(page, 'Thêm')
  await page.getByRole('list', { name: 'Các Nhóm' }).getByRole('button', { name: new RegExp(sangChuNhat.name) }).click()
  await expect(page).toHaveURL(secondUrl)
  await expect(fundBalance(page)).toHaveText('1.200.000đ')
  await page.goto('/')
  await expect(page).toHaveURL(secondUrl)
  await expect(fundBalance(page)).toHaveText('1.200.000đ')
})

test('sửa Mở sổ và đổi tên Nhóm', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  await seedGroup(uid, toiThuBa)

  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('500.000đ')

  await openFeature(page, 'Sửa Nhóm và Mở sổ')
  await expect(page.getByLabel('Tên Nhóm')).toHaveValue(toiThuBa.name)
  await expect(page.getByLabel('Số dư mở sổ')).toHaveValue('500.000')
  await expect(page.getByLabel('Tổng giá trị số cầu đó')).toHaveValue('480.000')

  await page.getByLabel('Tên Nhóm').fill('Cầu lông tối thứ Tư')
  // Gõ nhanh nghìn đồng: 750 rồi bấm 000.
  await page.getByLabel('Số dư mở sổ').fill('750')
  await page.getByRole('button', { name: 'Nhân 1.000 (gõ nhanh nghìn đồng)' }).first().click()
  await expect(page.getByLabel('Số dư mở sổ')).toHaveValue('750.000')
  await page.getByRole('button', { name: 'Lưu' }).click()
  // Lưu xong về trang trước (trang Tính năng), quay lại lần nữa về tab Thêm.
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()
  await page.getByRole('button', { name: 'Quay lại' }).click()

  await openTab(page, 'Tổng quan')
  await expect(page.getByRole('button', groupButton('Cầu lông tối thứ Tư'))).toBeVisible()
  await expect(fundBalance(page)).toHaveText('750.000đ')
  await page.reload()
  await expect(fundBalance(page)).toHaveText('750.000đ')
})

test('đăng xuất về màn hình Đăng nhập', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  await seedGroup(uid, toiThuBa)

  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('500.000đ')

  await openTab(page, 'Thêm')
  await page.getByRole('button', { name: 'Đăng xuất' }).click()
  await page.getByRole('dialog', { name: 'Đăng xuất?' }).getByRole('button', { name: 'Đăng xuất' }).click()
  await expect(page.getByRole('button', { name: 'Đăng nhập bằng Google' })).toBeVisible()
  await expect(page).toHaveURL('/')
  await page.reload()
  await expect(page.getByRole('button', { name: 'Đăng nhập bằng Google' })).toBeVisible()
})

test('Nhóm không mở được thì cho chọn Nhóm khác', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  await seedGroup(uid, toiThuBa)

  await page.goto('/groups/khong-co-nhom-nay')
  await signIn(page, user)
  await expect(page.getByRole('heading', { name: 'Không mở được Nhóm' })).toBeVisible()
  await page.getByRole('button', { name: new RegExp(toiThuBa.name) }).click()
  await expect(fundBalance(page)).toHaveText('500.000đ')
})
