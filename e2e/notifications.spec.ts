// Thông báo trong app (issue #65): hai Tài khoản trên Auth emulator, mỗi người một trình duyệt riêng.
// Thủ quỹ mời thì người kia thấy số trên chuông; mở trang Thông báo thì số về 0; bộ lọc "Lời mời" chỉ còn Lời mời
// đang chờ. Người kia đồng ý thì Thủ quỹ thấy Thông báo "đã đồng ý".
import { expect, test, type Browser, type Page } from '@playwright/test'
import { fundBalance, signIn } from './support/app.ts'
import { createGoogleAccount, seedGroup, seedInvitation, seedRecord, uniqueUser, type TestUser } from './support/emulators.ts'

const nhom = {
  name: 'Cầu lông tối thứ Năm',
  opening: { date: '2026-01-01', balance: 300_000, shuttleCount: 0, shuttleValue: 0 },
}

/** Trình duyệt thứ hai (cùng thiết bị và baseURL với project), đã đăng nhập `user`. */
async function secondBrowser(browser: Browser, user: TestUser): Promise<Page> {
  const { baseURL, ...device } = test.info().project.use
  const context = await browser.newContext({ ...device, baseURL })
  const page = await context.newPage()
  await page.goto('/')
  await signIn(page, user)
  return page
}

const bell = (page: Page) => page.getByRole('button', { name: /^Thông báo/ })
const badge = (page: Page) => bell(page).getByTestId('notification-badge')
const notices = (page: Page) => page.getByRole('list', { name: 'Thông báo' }).getByRole('listitem')

/** Thủ quỹ (đã Liên kết với "Hoàng") có Nhóm, Danh bạ có "Minh"; người được mời có Tài khoản riêng. */
async function seedTreasurerAndInvitee() {
  const treasurer = uniqueUser()
  const ownerId = await createGoogleAccount(treasurer)
  const groupId = await seedGroup(ownerId, nhom)
  await seedRecord(groupId, 'players', { name: 'Hoàng', accountId: ownerId })
  const minhId = await seedRecord(groupId, 'players', { name: 'Minh' })
  const invitee = uniqueUser('nguoi-xem')
  const inviteeUid = await createGoogleAccount(invitee)
  const invite = () =>
    seedInvitation({
      groupId,
      groupName: nhom.name,
      inviterId: ownerId,
      inviterName: 'Hoàng',
      email: invitee.email,
      kind: 'link',
      playerId: minhId,
      playerName: 'Minh',
    })
  return { treasurer, ownerId, invitee, inviteeUid, invite }
}

test('Thủ quỹ mời thì người kia thấy số trên chuông; mở trang thì số về 0; bộ lọc Lời mời chỉ còn Lời mời đang chờ', async ({ browser }) => {
  const { invitee, inviteeUid, invite } = await seedTreasurerAndInvitee()
  // Người được mời cũng là Thủ quỹ một Nhóm khác, có một Lời mời đã được đồng ý (không phải Lời mời đang chờ).
  const otherGroup = await seedGroup(inviteeUid, { ...nhom, name: 'Nhóm sáng Chủ nhật' })
  await seedRecord(otherGroup, 'players', { name: 'Lan', accountId: inviteeUid })
  await seedInvitation({
    groupId: otherGroup,
    groupName: 'Nhóm sáng Chủ nhật',
    inviterId: inviteeUid,
    inviterName: 'Lan',
    email: 'phong@example.com',
    kind: 'join',
    status: 'accepted',
    respondedAt: new Date(Date.now() - 60 * 60_000),
    responderId: 'phong',
    responderName: 'Phong',
  })

  const page = await secondBrowser(browser, invitee)
  await expect(fundBalance(page)).toHaveText('300.000đ')
  await expect(badge(page)).toHaveText('1')

  // Thủ quỹ mời: số trên chuông tăng ngay.
  await invite()
  await expect(badge(page)).toHaveText('2')
  await expect(bell(page)).toHaveAccessibleName('Thông báo, 2 chưa đọc')

  await bell(page).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Thông báo' })).toBeVisible()
  await expect(notices(page)).toHaveCount(2)
  await expect(notices(page).first()).toContainText('Hoàng đã mời bạn Liên kết với Người chơi Minh')
  await expect(notices(page).first()).toContainText(nhom.name)
  await expect(notices(page).first()).toContainText('Vừa xong')
  await expect(notices(page).nth(1)).toContainText('Phong đã đồng ý vào Nhóm và tự thêm mình vào Danh bạ')
  // Bản build E2E không có VITE_PUSH_WORKER_URL: phần push tắt, không có thẻ "Bật thông báo trên máy này" (issue #66).
  await expect(page.getByTestId('push-card')).toHaveCount(0)
  // Chấm chưa đọc theo mốc lúc mở trang.
  await expect(page.getByRole('img', { name: 'Chưa đọc' })).toHaveCount(2)

  // Bộ lọc "Lời mời" chỉ còn Lời mời đang chờ, có nút trả lời ngay trên dòng.
  await page.getByRole('button', { name: 'Lời mời (1)' }).click()
  await expect(notices(page)).toHaveCount(1)
  await expect(notices(page)).toContainText('Hoàng đã mời bạn Liên kết với Người chơi Minh')
  await expect(notices(page).getByRole('button', { name: 'Đồng ý' })).toBeVisible()
  await page.getByRole('button', { name: 'Tất cả' }).click()
  await expect(notices(page)).toHaveCount(2)

  // Quay lại: số trên chuông về 0; mở lại trang thì không còn chấm chưa đọc.
  await page.getByRole('button', { name: 'Quay lại' }).click()
  await expect(fundBalance(page)).toHaveText('300.000đ')
  await expect(bell(page)).toHaveAccessibleName('Thông báo')
  await expect(badge(page)).toHaveCount(0)
  await bell(page).click()
  await expect(notices(page)).toHaveCount(2)
  await expect(page.getByRole('img', { name: 'Chưa đọc' })).toHaveCount(0)
})

test('Người kia đồng ý từ trang Thông báo thì Thủ quỹ thấy Thông báo "đã đồng ý"', async ({ page, browser }) => {
  const { treasurer, invitee, invite } = await seedTreasurerAndInvitee()
  await invite()

  // Thủ quỹ đang mở Tổng quan: chưa có Thông báo nào.
  await page.goto('/')
  await signIn(page, treasurer)
  await expect(fundBalance(page)).toHaveText('300.000đ')
  await expect(bell(page)).toHaveAccessibleName('Thông báo')

  // Người được mời (chưa vào Nhóm nào): chuông trên màn bắt đầu → trang Thông báo → Đồng ý.
  const viewer = await secondBrowser(browser, invitee)
  await expect(viewer.getByRole('heading', { level: 1, name: 'Nhóm của bạn' })).toBeVisible()
  await expect(badge(viewer)).toHaveText('1')
  await bell(viewer).click()
  await notices(viewer).getByRole('button', { name: 'Đồng ý' }).click()
  await expect(viewer.getByRole('region', { name: 'Nhóm mời bạn' })).toContainText('Thủ quỹ: Hoàng')
  await viewer.getByRole('button', { name: 'Đồng ý' }).click()
  await expect(viewer.getByRole('region', { name: 'Tôi' })).toContainText('Tôi · Minh')
  // Lời mời đã trả lời thì rời trang Thông báo của người được mời.
  await expect(bell(viewer)).toHaveAccessibleName('Thông báo')

  // Thủ quỹ: số trên chuông, Thông báo "đã đồng ý".
  await expect(badge(page)).toHaveText('1')
  await bell(page).click()
  await expect(notices(page)).toHaveCount(1)
  await expect(notices(page)).toContainText('Minh đã đồng ý Liên kết với Người chơi Minh')
  await expect(notices(page)).toContainText(nhom.name)
  await expect(page.getByRole('button', { name: 'Lời mời (0)' })).toBeVisible()
})
