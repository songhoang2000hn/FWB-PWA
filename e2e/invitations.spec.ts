// Lời mời và Người xem (issue #64): hai Tài khoản trên Auth emulator, mỗi người một trình duyệt riêng.
// Thủ quỹ mời Liên kết từ trang Người chơi, người được mời đồng ý từ màn bắt đầu và chỉ xem; Lời mời vào Nhóm
// (tự nhập tên); Từ chối; Huỷ liên kết thì Người xem không mở được Nhóm nữa.
import { expect, test, type Browser, type Page } from '@playwright/test'
import { fundBalance, openRoster, signIn } from './support/app.ts'
import {
  createGoogleAccount,
  listInvitations,
  seedGroup,
  seedInvitation,
  seedRecord,
  seedViewer,
  uniqueUser,
  type TestUser,
} from './support/emulators.ts'

const nhom = {
  name: 'Cầu lông tối thứ Năm',
  opening: { date: '2026-01-01', balance: 300_000, shuttleCount: 0, shuttleValue: 0 },
}

/** Nhóm của một Thủ quỹ đã Liên kết với "Hoàng", Danh bạ có thêm "Minh". */
async function seedTreasurerGroup() {
  const treasurer = uniqueUser()
  const ownerId = await createGoogleAccount(treasurer)
  const groupId = await seedGroup(ownerId, nhom)
  await seedRecord(groupId, 'players', { name: 'Hoàng', accountId: ownerId })
  const minhId = await seedRecord(groupId, 'players', { name: 'Minh' })
  return { treasurer, ownerId, groupId, minhId }
}

/** Người được mời: Tài khoản tạo sẵn (email đã xác minh, như đăng nhập Google thật). */
async function seedInvitee() {
  const user = uniqueUser('nguoi-xem')
  const uid = await createGoogleAccount(user)
  return { user, uid }
}

/** Trình duyệt thứ hai (cùng thiết bị và baseURL với project), đã đăng nhập `user` từ trang `path`. */
async function secondBrowser(browser: Browser, user: TestUser, path = '/'): Promise<Page> {
  const { baseURL, ...device } = test.info().project.use
  const context = await browser.newContext({ ...device, baseURL })
  const page = await context.newPage()
  await page.goto(path)
  await signIn(page, user)
  return page
}

const invitationCard = (page: Page, groupName: string) =>
  page.getByRole('list', { name: 'Lời mời' }).getByRole('listitem', { name: `Lời mời vào ${groupName}` })

/** Người xem không thấy nút ghi nào trên Tổng quan. */
async function expectReadOnlyOverview(page: Page) {
  await expect(fundBalance(page)).toHaveText('300.000đ')
  await expect(page.getByRole('button', { name: 'Nhóm: Cầu lông tối thứ Năm. Chuyển Nhóm' })).toContainText('Người xem')
  await expect(page.getByRole('button', { name: 'Kiểm quỹ' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Thêm Buổi chơi' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Nhập cầu' })).toHaveCount(0)
  await expect(page.getByRole('region', { name: 'Gợi ý Liên kết' })).toHaveCount(0)
}

test('Thủ quỹ mời Liên kết với Minh; người được mời đồng ý từ màn bắt đầu, thấy khối Tôi và chỉ xem', async ({ page, browser }) => {
  const { treasurer, groupId } = await seedTreasurerGroup()
  const invitee = await seedInvitee()

  // Thủ quỹ: Danh bạ → Minh → Mời Liên kết.
  await page.goto('/')
  await signIn(page, treasurer)
  await expect(fundBalance(page)).toHaveText('300.000đ')
  await openRoster(page)
  await page.getByRole('button', { name: /^Minh/ }).click()
  await expect(page.getByRole('heading', { level: 1, name: 'Minh' })).toBeVisible()
  const account = page.getByRole('region', { name: 'Khối Tài khoản' })
  await account.getByRole('button', { name: 'Mời Liên kết' }).click()
  const sheet = page.getByRole('dialog', { name: 'Mời Minh Liên kết' })
  // Email của chính Thủ quỹ thì báo lỗi.
  await sheet.getByLabel('Email Google của người được mời').fill(treasurer.email)
  await sheet.getByRole('button', { name: 'Gửi Lời mời' }).click()
  await expect(sheet).toContainText('Liên kết với Hoàng')
  await sheet.getByLabel('Email Google của người được mời').fill(invitee.user.email.toUpperCase())
  await sheet.getByRole('button', { name: 'Gửi Lời mời' }).click()
  const sent = page.getByRole('dialog', { name: 'Đã gửi Lời mời' })
  await expect(sent.getByTestId('invitation-message')).toContainText(invitee.user.email)
  await sent.getByRole('button', { name: 'Xong' }).click()
  await expect(account).toContainText(invitee.user.email)
  await expect(account).toContainText('Đang chờ')

  // Người được mời: màn bắt đầu có thẻ Lời mời, Đồng ý → trang Lời mời → Đồng ý.
  const viewer = await secondBrowser(browser, invitee.user)
  await expect(viewer.getByRole('heading', { level: 1, name: 'Nhóm của bạn' })).toBeVisible()
  const card = invitationCard(viewer, nhom.name)
  await expect(card).toContainText('Hoàng đã mời bạn Liên kết với Người chơi Minh')
  await card.getByRole('button', { name: 'Đồng ý' }).click()
  await expect(viewer.getByRole('region', { name: 'Nhóm mời bạn' })).toContainText('Thủ quỹ: Hoàng')
  await viewer.getByRole('button', { name: 'Đồng ý' }).click()

  // Tổng quan của Người xem: khối Tôi là Minh, không có nút ghi.
  await expect(viewer.getByRole('region', { name: 'Tôi' })).toContainText('Tôi · Minh')
  await expectReadOnlyOverview(viewer)
  // Danh bạ: không có nút thêm, Minh có tag Bạn; trang Hoàng không lộ email Thủ quỹ.
  await openRoster(viewer)
  await expect(viewer.getByRole('button', { name: /^Thêm (Người chơi giao lưu|Thành viên cố định)/ })).toHaveCount(0)
  await viewer.getByRole('button', { name: /^Hoàng/ }).click()
  await expect(viewer.getByRole('region', { name: 'Khối Tài khoản' })).toContainText('Hoàng đã Liên kết với một Tài khoản.')
  await expect(viewer.getByText(treasurer.email)).toHaveCount(0)
  await expect(viewer.getByRole('button', { name: 'Sửa tên Người chơi' })).toHaveCount(0)
  await expect(viewer.getByRole('button', { name: /Xoá Người chơi/ })).toHaveCount(0)
  // Trang chỉ Thủ quỹ thì quay về Tổng quan.
  await viewer.goto(`/groups/${groupId}/accounts`)
  await expect(viewer.getByRole('region', { name: 'Tôi' })).toBeVisible()

  // Thủ quỹ: Minh đã Liên kết, kèm email.
  await expect(account).toContainText(invitee.user.email)
  await expect(account.getByRole('button', { name: 'Huỷ liên kết' })).toBeVisible()
  await expect(account.getByRole('img', { name: 'Đã Liên kết' })).toBeVisible()
})

test('Lời mời vào Nhóm: người được mời tự nhập tên (không trùng Danh bạ) và có mặt trong Danh bạ', async ({ page, browser }) => {
  const { treasurer, ownerId, groupId } = await seedTreasurerGroup()
  const invitee = await seedInvitee()
  await seedInvitation({
    groupId,
    groupName: nhom.name,
    inviterId: ownerId,
    inviterName: 'Hoàng',
    email: invitee.user.email,
    kind: 'join',
    playerNames: ['Hoàng', 'Minh'],
  })

  const viewer = await secondBrowser(browser, invitee.user)
  const card = invitationCard(viewer, nhom.name)
  await expect(card).toContainText('Hoàng đã mời bạn vào Nhóm')
  await card.getByRole('button', { name: 'Đồng ý' }).click()
  await viewer.getByRole('button', { name: 'Tiếp tục' }).click()
  const name = viewer.getByLabel('Tên của bạn trong Danh bạ')
  await expect(name).toHaveValue(invitee.user.name)
  await name.fill('minh')
  await viewer.getByRole('button', { name: 'Vào Nhóm' }).click()
  await expect(viewer.getByText('Danh bạ đã có Người chơi tên này.', { exact: false })).toBeVisible()
  await name.fill('Lan')
  await viewer.getByLabel('Ghi chú (không bắt buộc)').fill('đánh đôi nữ')
  await viewer.getByRole('button', { name: 'Vào Nhóm' }).click()
  await expect(viewer.getByRole('region', { name: 'Tôi' })).toContainText('Tôi · Lan')
  await expectReadOnlyOverview(viewer)

  // Thủ quỹ thấy Lan trong Danh bạ, đã Liên kết.
  await page.goto('/')
  await signIn(page, treasurer)
  await openRoster(page)
  await page.getByRole('button', { name: /^Lan/ }).click()
  const account = page.getByRole('region', { name: 'Khối Tài khoản' })
  await expect(account).toContainText(invitee.user.email)
  await expect(page.getByText('đánh đôi nữ')).toBeVisible()
})

test('Từ chối Lời mời thì thẻ biến mất khỏi màn bắt đầu', async ({ browser }) => {
  const { ownerId, groupId, minhId } = await seedTreasurerGroup()
  const invitee = await seedInvitee()
  await seedInvitation({
    groupId,
    groupName: nhom.name,
    inviterId: ownerId,
    inviterName: 'Hoàng',
    email: invitee.user.email,
    kind: 'link',
    playerId: minhId,
    playerName: 'Minh',
  })

  const viewer = await secondBrowser(browser, invitee.user)
  const card = invitationCard(viewer, nhom.name)
  await card.getByRole('button', { name: 'Từ chối' }).click()
  await expect(viewer.getByText('Đã từ chối Lời mời của Hoàng')).toBeVisible()
  await expect(card).toHaveCount(0)
  await expect(viewer.getByTestId('my-email')).toHaveText(invitee.user.email)
  await expect(viewer.getByText('Bạn chưa vào Nhóm nào.')).toBeVisible()
  await expect.poll(async () => (await listInvitations(invitee.user.email)).map((i) => i.fields.status)).toEqual(['declined'])
})

test('Thủ quỹ Huỷ liên kết thì Người xem không mở được Nhóm nữa', async ({ page, browser }) => {
  const { treasurer, ownerId, groupId, minhId } = await seedTreasurerGroup()
  const invitee = await seedInvitee()
  await seedViewer({ id: groupId, name: nhom.name, ownerId }, { uid: invitee.uid, email: invitee.user.email }, { id: minhId, name: 'Minh' })

  // Người xem đang mở Nhóm.
  const viewer = await secondBrowser(browser, invitee.user)
  await expect(viewer.getByRole('region', { name: 'Tôi' })).toContainText('Tôi · Minh')

  // Thủ quỹ Huỷ liên kết từ trang Minh.
  await page.goto('/')
  await signIn(page, treasurer)
  await openRoster(page)
  await page.getByRole('button', { name: /^Minh/ }).click()
  const account = page.getByRole('region', { name: 'Khối Tài khoản' })
  await expect(account).toContainText(invitee.user.email)
  await account.getByRole('button', { name: 'Huỷ liên kết' }).click()
  await page.getByRole('dialog', { name: 'Huỷ liên kết Minh?' }).getByRole('button', { name: 'Huỷ liên kết' }).click()
  await expect(account.getByRole('button', { name: 'Mời Liên kết' })).toBeVisible()

  // Người xem: mất quyền ngay, mở lại link Nhóm cũng không được; Danh bạ của Thủ quỹ vẫn giữ Minh.
  await expect(viewer.getByRole('heading', { level: 1, name: 'Không mở được Nhóm' })).toBeVisible()
  await viewer.goto(`/groups/${groupId}`)
  await expect(viewer.getByRole('heading', { level: 1, name: 'Không mở được Nhóm' })).toBeVisible()
  await expect(viewer.getByText('300.000đ')).toHaveCount(0)
  await expect(viewer.getByText('Bạn chưa vào Nhóm nào.')).toBeVisible()
})

test('Người xem tự Huỷ liên kết thì về màn bắt đầu, Nhóm không còn trong danh sách', async ({ browser }) => {
  const { ownerId, groupId, minhId } = await seedTreasurerGroup()
  const invitee = await seedInvitee()
  await seedViewer({ id: groupId, name: nhom.name, ownerId }, { uid: invitee.uid, email: invitee.user.email }, { id: minhId, name: 'Minh' })

  const viewer = await secondBrowser(browser, invitee.user)
  await viewer.getByRole('button', { name: 'Mở trang của tôi' }).click()
  const account = viewer.getByRole('region', { name: 'Khối Tài khoản' })
  await expect(account).toContainText('Tài khoản của bạn')
  await expect(account).toContainText('Người xem')
  await account.getByRole('button', { name: 'Huỷ liên kết' }).click()
  await viewer.getByRole('dialog', { name: 'Huỷ liên kết?' }).getByRole('button', { name: 'Huỷ liên kết' }).click()
  await expect(viewer.getByRole('heading', { level: 1, name: 'Nhóm của bạn' })).toBeVisible()
  await expect(viewer.getByText('Bạn chưa vào Nhóm nào.')).toBeVisible()
  await expect.poll(async () => (await listInvitations(invitee.user.email)).map((i) => i.fields.status)).toEqual(['unlinked'])
})
