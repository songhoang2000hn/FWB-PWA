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

/**
 * Màn bắt đầu (Tài khoản chưa vào Nhóm nào): bấm "Tạo Nhóm mới và làm Thủ quỹ" rồi chờ form "Tạo Nhóm đầu tiên".
 */
export async function openFirstGroupForm(page: Page) {
  await expect(page.getByRole('heading', { level: 1, name: 'Nhóm của bạn' })).toBeVisible()
  await page.getByRole('button', { name: 'Tạo Nhóm mới và làm Thủ quỹ' }).click()
  await expect(page.getByRole('heading', { name: 'Tạo Nhóm đầu tiên' })).toBeVisible()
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

/** Tháng hiện tại theo giờ Việt Nam (`YYYY-MM`), như app dùng. */
export function currentMonthInVietnam(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit' }).format(new Date())
}

/** Hôm nay theo giờ Việt Nam (`YYYY-MM-DD`), như app dùng. */
export function todayInVietnam(): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

/** `2026-12-13` → `13/12`, như app hiển thị ngày ngắn. */
export function dayMonthText(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`
}

/** `2026-03` → `tháng 3/2026`, như app hiển thị giữa câu. */
export function monthText(month: string): string {
  const [year, m] = month.split('-')
  return `tháng ${Number(m)}/${year}`
}

/** Tháng ngay sau `month`. */
export function nextMonthOf(month: string): string {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, '0')}`
}

/** Dải lối tắt dưới thẻ Số dư Quỹ trên Tổng quan. */
export function shortcutStrip(page: Page) {
  return page.getByRole('navigation', { name: 'Lối tắt' })
}

/**
 * Mở một màn qua chip lối tắt trên Tổng quan (mặc định ghim Danh bạ và Giao dịch khác) và chờ tiêu đề
 * của nó. Quay lại thì về Tổng quan.
 */
export async function openShortcut(page: Page, chip: 'Danh bạ' | 'Giao dịch', title: string) {
  await openTab(page, 'Tổng quan')
  await shortcutStrip(page).getByRole('button', { name: chip, exact: true }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}

/** Mở Danh bạ qua lối tắt trên Tổng quan. */
export async function openRoster(page: Page) {
  await openShortcut(page, 'Danh bạ', 'Danh bạ')
}

/** Tháng ngay trước `month`. */
export function previousMonthOf(month: string): string {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return m === 1 ? `${year - 1}-12` : `${year}-${String(m - 1).padStart(2, '0')}`
}

/** `2026-03-05` → `05/03/2026`, như app hiển thị ngày đầy đủ. */
export function dateText(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`
}

/** Dòng của một Thành viên cố định trong tab Phí tháng. */
export function monthlyFeeRow(page: Page, name: string) {
  return page.getByRole('list', { name: 'Thành viên cố định trong tháng' }).getByRole('listitem', { name, exact: true })
}

/** Số quả hiện có và dòng tóm tắt (Ống cầu + quả lẻ, Giá bình quân) trên tab Kho cầu. */
export function shuttleStock(page: Page) {
  return { count: page.getByTestId('shuttle-count'), summary: page.getByTestId('shuttle-summary') }
}

/** Mở màn Các Nhóm từ tab Thêm. */
export async function openGroups(page: Page) {
  await openTab(page, 'Thêm')
  await page.getByRole('button', { name: /^Các Nhóm/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Các Nhóm' })).toBeVisible()
}

/** Mở trang Tính năng của Nhóm từ tab Thêm. */
export async function openFeatures(page: Page) {
  await openTab(page, 'Thêm')
  await page.getByRole('button', { name: /^Tính năng của Nhóm/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Tính năng' })).toBeVisible()
}

/** Danh sách tính năng trên trang Tính năng. */
export function featureList(page: Page) {
  return page.getByRole('list', { name: 'Tính năng của Nhóm' })
}

/**
 * Mở một tính năng của Nhóm (Sổ, Công nợ, Giao dịch khác, Kiểm quỹ...) qua tab Thêm → Tính năng của Nhóm,
 * và chờ tiêu đề của nó. Quay lại thì về trang Tính năng (không có thanh tab), quay lại lần nữa về tab Thêm.
 */
export async function openFeature(
  page: Page,
  title: 'Sửa Nhóm và Mở sổ' | 'QR Quỹ' | 'Sổ' | 'Công nợ' | 'Giao dịch khác' | 'Kiểm quỹ' | 'Danh bạ',
) {
  await openFeatures(page)
  await featureList(page).getByRole('listitem', { name: title, exact: true }).getByRole('button', { name: new RegExp(`^${title}`) }).click()
  await expect(page.getByRole('heading', { level: 1, name: title })).toBeVisible()
}
