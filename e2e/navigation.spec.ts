import { expect, test, type Page } from '@playwright/test'
import { fundBalance, openRoster, signIn } from './support/app.ts'
import { createGoogleAccount, seedGroup, seedPlayer, uniqueUser } from './support/emulators.ts'

const nhom = {
  name: 'Cầu lông tối thứ Năm',
  opening: { date: '2026-01-01', balance: 0, shuttleCount: 0, shuttleValue: 0 },
}

const scrollY = (page: Page) => page.evaluate(() => window.scrollY)

test('chuyển trang luôn bắt đầu ở đầu trang, kể cả khi bấm quay lại', async ({ page }) => {
  const user = uniqueUser()
  const uid = await createGoogleAccount(user)
  const groupId = await seedGroup(uid, nhom)
  // Đủ nhiều Người chơi để Danh bạ dài hơn màn hình.
  const names = Array.from({ length: 30 }, (_, i) => `Người chơi ${String(i + 1).padStart(2, '0')}`)
  for (const name of names) await seedPlayer(groupId, name)

  await page.goto('/')
  await signIn(page, user)
  await expect(fundBalance(page)).toBeVisible()
  await openRoster(page)
  const others = page.getByRole('list', { name: 'Người chơi khác' })
  // Danh bạ hiện dần 20 người mỗi lần: cuộn tới cuối để hiện hết.
  await expect(others.getByRole('listitem')).toHaveCount(20)
  await page.getByTestId('more-loader').scrollIntoViewIfNeeded()
  await expect(others.getByRole('listitem')).toHaveCount(names.length)

  // Cuộn xuống cuối Danh bạ rồi mở Người chơi cuối cùng: trang chi tiết bắt đầu ở đầu trang.
  const last = names.at(-1)!
  await others.getByRole('button', { name: new RegExp(last) }).scrollIntoViewIfNeeded()
  await expect.poll(() => scrollY(page)).toBeGreaterThan(0)
  await others.getByRole('button', { name: new RegExp(last) }).click()
  await expect(page.getByRole('heading', { level: 1, name: last })).toBeVisible()
  await expect.poll(() => scrollY(page)).toBe(0)

  // Bấm quay lại (của trình duyệt): Danh bạ cũng bắt đầu ở đầu trang, không về chỗ đã cuộn.
  await page.goBack()
  await expect(page.getByRole('heading', { level: 1, name: 'Danh bạ' })).toBeVisible()
  // Đổi đường dẫn thì danh sách bắt đầu lại từ 20 dòng đầu.
  await expect(others.getByRole('listitem')).toHaveCount(20)
  await expect.poll(() => scrollY(page)).toBe(0)
  expect(await page.evaluate(() => window.history.scrollRestoration)).toBe('manual')
})
