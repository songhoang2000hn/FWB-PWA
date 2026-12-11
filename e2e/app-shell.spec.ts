import { expect, test } from '@playwright/test'

test('mở app khi chưa đăng nhập thấy màn hình Đăng nhập FWB', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'FWB' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Đăng nhập bằng Google' })).toBeVisible()
  await expect(page).toHaveTitle('FWB')
})

test('bản build cài được như PWA: có manifest và service worker', async ({ page }) => {
  await page.goto('/')

  const manifestHref = await page.locator('link[rel="manifest"]').getAttribute('href')
  expect(manifestHref).toBeTruthy()
  const manifest = await (await page.request.get(manifestHref!)).json()
  expect(manifest).toMatchObject({ short_name: 'FWB', lang: 'vi', display: 'standalone', start_url: '/' })
  const sizes = manifest.icons.map((i: { sizes: string }) => i.sizes)
  expect(sizes).toEqual(expect.arrayContaining(['192x192', '512x512']))
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === 'maskable')).toBe(true)

  const swActive = await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready
    return !!reg.active
  })
  expect(swActive).toBe(true)
})

test('Firebase emulator đang chạy cho E2E', async ({ request }) => {
  const auth = await request.get('http://127.0.0.1:9099/')
  expect(auth.ok()).toBe(true)
  const firestore = await request.get('http://127.0.0.1:8080/')
  expect(firestore.ok()).toBe(true)
})
