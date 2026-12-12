import { expect, test } from '@playwright/test'
import { createGroupViaForm, fundBalance, openFeature, openGroups, openTab, signIn } from './support/app.ts'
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
  await openGroups(page)
  await page.getByRole('button', { name: 'Tạo Nhóm mới' }).click()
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

  // Chuyển Nhóm từ màn Các Nhóm (tab Thêm → Các Nhóm).
  await openGroups(page)
  await page.getByRole('list', { name: 'Các Nhóm' }).getByRole('button', { name: new RegExp(sangChuNhat.name) }).click()
  await expect(page).toHaveURL(secondUrl)
  await expect(page.getByText(`Đã chuyển sang ${sangChuNhat.name}`)).toBeVisible()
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

test('màn Các Nhóm: Nhóm đang xem đầu tiên, hiện dần khi cuộn, tìm theo tên, chuyển Nhóm; sheet Chọn Nhóm cũng vậy', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const opening = { date: '2026-03-15', balance: 0, shuttleCount: 0, shuttleValue: 0 }
  const names = Array.from({ length: 24 }, (_, i) => `Nhóm ${String(i + 1).padStart(2, '0')}`)
  await Promise.all(names.map((name) => seedGroup(uid, { name, opening })))
  // Nhóm đang xem: tên xếp cuối theo A–Z nhưng vẫn đứng đầu danh sách.
  const currentId = await seedGroup(uid, { name: 'Sân Ánh Dương', opening: { ...opening, balance: 300_000 } })

  await page.goto(`/groups/${currentId}`)
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('300.000đ')

  // Tab Thêm chỉ còn một dòng "Các Nhóm" có số Nhóm và Nhóm đang xem.
  await openTab(page, 'Thêm')
  await expect(page.getByRole('button', { name: /^Các Nhóm/ })).toContainText('25 Nhóm · đang xem Sân Ánh Dương')
  await expect(page.getByRole('button', { name: '+ Tạo Nhóm mới' })).toHaveCount(0)
  await openGroups(page)

  const list = page.getByRole('list', { name: 'Các Nhóm' })
  const rows = list.getByRole('listitem')
  const loader = page.getByTestId('more-loader')
  await expect(rows).toHaveCount(20)
  await expect(rows.first()).toContainText('Sân Ánh Dương')
  await expect(rows.first()).toContainText('Đang xem')
  await expect(rows.nth(1)).toContainText('Nhóm 01')
  await expect(rows.nth(1)).toContainText('Mở sổ 15/03/2026')

  // Cuộn tới cuối thì hiện thêm phần còn lại.
  await loader.scrollIntoViewIfNeeded()
  await expect(rows).toHaveCount(25)
  await expect(rows.last()).toContainText('Nhóm 24')
  await expect(loader).toHaveCount(0)

  // Tìm theo tên.
  await page.getByLabel('Tìm tên Nhóm').fill('nhóm 1')
  await expect(rows).toHaveCount(10)
  await expect(rows.first()).toContainText('Nhóm 10')
  await page.getByLabel('Tìm tên Nhóm').fill('không có nhóm này')
  await expect(rows).toHaveCount(0)
  await expect(page.getByText('Không tìm thấy Nhóm.')).toBeVisible()

  // Bấm Nhóm đang xem thì về Tổng quan của nó, không chuyển Nhóm.
  await page.getByLabel('Tìm tên Nhóm').fill('')
  await rows.first().click()
  await expect(page).toHaveURL(new RegExp(`/groups/${currentId}$`))
  await expect(page.getByText('Đã chuyển sang')).toHaveCount(0)

  // Chuyển Nhóm từ màn Các Nhóm.
  await openGroups(page)
  await page.getByLabel('Tìm tên Nhóm').fill('Nhóm 07')
  await list.getByRole('button', { name: /Nhóm 07/ }).click()
  await expect(page.getByText('Đã chuyển sang Nhóm 07')).toBeVisible()
  await expect(page.getByRole('button', groupButton('Nhóm 07'))).toBeVisible()
  await expect(fundBalance(page)).toHaveText('0đ')

  // Sheet Chọn Nhóm: cùng danh sách, hiện dần khi cuộn trong sheet, có ô tìm.
  await page.getByRole('button', groupButton('Nhóm 07')).click()
  const sheet = page.getByRole('dialog', { name: 'Chọn Nhóm' })
  const sheetRows = sheet.getByRole('list', { name: 'Các Nhóm' }).getByRole('listitem')
  await expect(sheetRows).toHaveCount(20)
  await expect(sheetRows.first()).toContainText('Nhóm 07')
  await sheet.getByTestId('more-loader').scrollIntoViewIfNeeded()
  await expect(sheetRows).toHaveCount(25)
  await sheet.getByLabel('Tìm tên Nhóm').fill('ánh dương')
  await expect(sheetRows).toHaveCount(1)
  await sheetRows.first().click()
  await expect(sheet).toBeHidden()
  await expect(page.getByText('Đã chuyển sang Sân Ánh Dương')).toBeVisible()
  await expect(fundBalance(page)).toHaveText('300.000đ')
})

test('sheet Chọn Nhóm: nút "Tất cả" mở màn Các Nhóm', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, toiThuBa)
  await seedGroup(uid, sangChuNhat)
  // Mở app thì vào Nhóm đang dùng đầu tiên theo A–Z.
  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toHaveText('500.000đ')

  await page.getByRole('button', groupButton(toiThuBa.name)).click()
  const sheet = page.getByRole('dialog', { name: 'Chọn Nhóm' })
  // "Tất cả" đứng bên trái "Tạo Nhóm mới".
  const all = sheet.getByRole('button', { name: 'Tất cả' })
  const create = sheet.getByRole('button', { name: 'Tạo Nhóm mới' })
  expect((await all.boundingBox())!.x).toBeLessThan((await create.boundingBox())!.x)
  await all.click()
  await expect(sheet).toBeHidden()
  await expect(page.getByRole('heading', { level: 1, name: 'Các Nhóm' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`/groups/${groupId}/groups$`))
  await expect(page.getByRole('list', { name: 'Các Nhóm' }).getByRole('listitem')).toHaveCount(2)
})
