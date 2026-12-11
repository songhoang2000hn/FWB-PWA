// Thao tác trên app cho E2E: đăng nhập Google qua popup của Auth emulator, tạo Nhóm qua giao diện...
import { expect, type Page } from '@playwright/test'
import { lookupUid, type SeedOpening, type TestUser } from './emulators.ts'

/**
 * Bấm "Đăng nhập bằng Google" (trang phải đang ở màn hình Đăng nhập) rồi chọn tài khoản trong popup
 * của Auth emulator: tài khoản đã có thì chọn, chưa có thì "Add new account". Trả về uid.
 */
export async function signIn(page: Page, user: TestUser): Promise<string> {
  const popupOpened = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Đăng nhập bằng Google' }).click()
  const popup = await popupOpened
  await popup.waitForLoadState()

  const existing = popup.locator('li.js-reuse-account', { hasText: user.email })
  const addNew = popup.getByText('Add new account')
  await expect(existing.or(addNew).first()).toBeVisible()
  if (await existing.count()) {
    await existing.click()
  } else {
    await addNew.click()
    await popup.locator('#email-input').fill(user.email)
    await popup.locator('#display-name-input').fill(user.name)
    await popup.locator('#sign-in').click()
  }
  await popup.waitForEvent('close')
  await expect(page.getByRole('button', { name: 'Đăng nhập bằng Google' })).toBeHidden()
  return lookupUid(user.email)
}

/** Điền form Tạo Nhóm (đang mở) và bấm Tạo Nhóm; chờ tới Tổng quan của Nhóm mới. */
export async function createGroupViaForm(page: Page, { name, opening }: { name: string; opening: SeedOpening }) {
  await page.getByLabel('Tên Nhóm').fill(name)
  await page.getByLabel('Ngày Mở sổ').fill(opening.date)
  await page.getByLabel('Số dư mở sổ').fill(String(opening.balance))
  await page.getByLabel('Số quả cầu đang có').fill(String(opening.shuttleCount))
  await page.getByLabel('Tổng giá trị số cầu đó').fill(String(opening.shuttleValue))
  await page.getByRole('button', { name: 'Tạo Nhóm' }).click()
  await expect(page.getByRole('button', { name: `Nhóm: ${name}. Chuyển Nhóm` })).toBeVisible()
}

/** Mở một tab ở thanh dưới. */
export async function openTab(page: Page, label: 'Tổng quan' | 'Buổi chơi' | 'Phí tháng' | 'Kho cầu' | 'Thêm') {
  await page.getByRole('navigation', { name: 'Các mục của Nhóm' }).getByRole('link', { name: label }).click()
}

/** Số dư Quỹ đang hiện trên Tổng quan. */
export function fundBalance(page: Page) {
  return page.getByTestId('fund-balance')
}
