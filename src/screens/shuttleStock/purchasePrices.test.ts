import { describe, expect, it } from 'vitest'
import type { ShuttlePurchase } from '../../domain'
import { lastTubePrice, loosePriceFromTube, totalFromPrices } from './purchasePrices'

describe('Tổng tiền gợi ý của Lần nhập cầu', () => {
  it('nhân số Ống cầu với giá 1 Ống cầu', () => {
    expect(totalFromPrices({ tubes: 2, looseShuttles: 0, tubePrice: 325_000, loosePrice: null })).toBe(650_000)
  })

  it('quả lẻ tính theo giá ống: giá 1 Ống cầu chia 12, làm tròn tổng đến đồng', () => {
    expect(totalFromPrices({ tubes: 2, looseShuttles: 6, tubePrice: 325_000, loosePrice: null })).toBe(812_500)
    expect(totalFromPrices({ tubes: 0, looseShuttles: 1, tubePrice: 325_000, loosePrice: null })).toBe(27_083)
  })

  it('quả lẻ có giá riêng', () => {
    expect(totalFromPrices({ tubes: 1, looseShuttles: 3, tubePrice: 300_000, loosePrice: 30_000 })).toBe(390_000)
    expect(totalFromPrices({ tubes: 0, looseShuttles: 3, tubePrice: null, loosePrice: 30_000 })).toBe(90_000)
  })

  it('thiếu giá cần dùng hoặc không mua gì thì không gợi ý', () => {
    expect(totalFromPrices({ tubes: 2, looseShuttles: 0, tubePrice: null, loosePrice: null })).toBeNull()
    expect(totalFromPrices({ tubes: 0, looseShuttles: 2, tubePrice: null, loosePrice: null })).toBeNull()
    expect(totalFromPrices({ tubes: 0, looseShuttles: 0, tubePrice: 300_000, loosePrice: null })).toBeNull()
  })

  it('giá 1 quả lẻ theo giá ống làm tròn đến đồng', () => {
    expect(loosePriceFromTube(325_000)).toBe(27_083)
  })
})

describe('Giá 1 Ống cầu điền sẵn', () => {
  const purchase = (p: Partial<ShuttlePurchase>): ShuttlePurchase => ({
    id: 'p',
    createdAt: 0,
    date: '2026-01-01',
    tubes: 1,
    looseShuttles: 0,
    amount: 300_000,
    ...p,
  })

  it('lấy từ Lần nhập cầu gần nhất chỉ gồm Ống cầu', () => {
    expect(
      lastTubePrice([
        purchase({ date: '2026-02-01', tubes: 2, amount: 640_000 }),
        purchase({ date: '2026-03-01', tubes: 1, looseShuttles: 6, amount: 480_000 }),
        purchase({ date: '2026-01-01', tubes: 1, amount: 300_000 }),
      ]),
    ).toBe(320_000)
  })

  it('chưa có Lần nhập cầu nào thì để trống', () => {
    expect(lastTubePrice([])).toBeNull()
  })
})
