import { afterEach, describe, expect, it, vi } from 'vitest'
import { deriveLedger, splitIntoTubes, type ShuttleStockState } from './index'
import { aGroup } from './testing/groupBuilder'

const ASOF = '2026-12-31'

/** Dòng lịch sử Kho cầu của một Buổi chơi. */
function sessionEntry(stock: ShuttleStockState, sessionId: string) {
  const entry = stock.history.find((e) => e.kind === 'session' && e.sessionId === sessionId)
  if (entry?.kind !== 'session') throw new Error(`Không có Buổi chơi ${sessionId} trong lịch sử Kho cầu`)
  return entry
}

describe('Kho cầu và Giá bình quân', () => {
  describe('Mở sổ', () => {
    it('Mở sổ rỗng: Kho cầu và Giá bình quân lấy từ tồn kho ban đầu', () => {
      const group = aGroup({ date: '2026-01-01', shuttleCount: 24, shuttleValue: 480_000 }).build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.count).toBe(24)
      expect(shuttleStock.averageCost).toBe(20_000)
      expect(shuttleStock.history).toEqual([
        { kind: 'opening', date: '2026-01-01', change: 24, count: 24, averageCost: 20_000 },
      ])
    })

    it('Mở sổ không có cầu: Kho cầu 0, chưa có Giá bình quân', () => {
      const { shuttleStock } = deriveLedger(aGroup().build(), ASOF)

      expect(shuttleStock.count).toBe(0)
      expect(shuttleStock.averageCost).toBeNull()
    })

    it('Mở sổ rỗng: các phần khác của sổ để trống, Số dư bằng Số dư mở sổ', () => {
      const ledger = deriveLedger(aGroup({ balance: 1_500_000 }).build(), ASOF)

      expect(ledger.asOf).toBe(ASOF)
      expect(ledger.fund.balance).toBe(1_500_000)
      expect(ledger.fund.entries).toEqual([])
      expect(ledger.sessions).toEqual({})
      expect(ledger.months.every((m) => m.fee === null && m.members.length === 0)).toBe(true)
      expect(ledger.debts).toEqual([])
    })
  })

  describe('Giá bình quân gia quyền di động', () => {
    it('nhiều Lần nhập cầu giá khác nhau xen kẽ Buổi chơi', () => {
      const group = aGroup({ date: '2026-01-01', shuttleCount: 12, shuttleValue: 240_000 })
        .purchase({ id: 'p1', date: '2026-01-10', tubes: 2, amount: 600_000 })
        .session({ id: 's1', date: '2026-01-12', shuttlesUsed: 6 })
        .purchase({ id: 'p2', date: '2026-01-15', tubes: 1, looseShuttles: 6, amount: 540_000 })
        .session({ id: 's2', date: '2026-01-20', shuttlesUsed: 8 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      // 12 quả × 20.000 + 24 quả × 25.000 = 840.000 cho 36 quả.
      const afterP1 = 840_000 / 36
      // Buổi chơi không đổi Giá bình quân; còn 30 quả. Nhập 18 quả × 30.000.
      const afterP2 = (30 * afterP1 + 540_000) / 48
      const history = shuttleStock.history
      expect(history.map((e) => [e.kind, e.change, e.count])).toEqual([
        ['opening', 12, 12],
        ['purchase', 24, 36],
        ['session', -6, 30],
        ['purchase', 18, 48],
        ['session', -8, 40],
      ])
      expect(history[1]).toMatchObject({ purchaseId: 'p1', amount: 600_000 })
      expect(history[1].averageCost).toBeCloseTo(afterP1, 6)
      expect(history[2]).toMatchObject({ sessionId: 's1', shortage: 0 })
      expect(history[2].averageCost).toBeCloseTo(afterP1, 6)
      expect(history[3].averageCost).toBeCloseTo(afterP2, 6)
      expect(history[4]).toMatchObject({ sessionId: 's2', shortage: 0 })
      expect(shuttleStock.count).toBe(40)
      expect(shuttleStock.averageCost).toBeCloseTo(afterP2, 6)
    })

    it('Buổi chơi dùng Giá bình quân tại thời điểm của nó, không phải giá hiện tại', () => {
      const group = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ id: 's1', date: '2026-01-05', shuttlesUsed: 4 })
        .purchase({ date: '2026-01-10', tubes: 1, amount: 360_000 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(sessionEntry(shuttleStock, 's1').unitCost).toBe(20_000)
      expect(shuttleStock.averageCost).toBeCloseTo((8 * 20_000 + 360_000) / 20, 6)
    })

    it('bản ghi được xếp theo ngày, không theo thứ tự trong dữ liệu gốc', () => {
      const group = aGroup({ shuttleCount: 0 })
        .session({ date: '2026-01-20', shuttlesUsed: 5 })
        .purchase({ date: '2026-01-10', tubes: 1, amount: 240_000 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.history.map((e) => e.kind)).toEqual(['opening', 'purchase', 'session'])
      expect(shuttleStock.count).toBe(7)
      expect(shuttleStock.history[2]).toMatchObject({ shortage: 0, unitCost: 20_000 })
    })
  })

  describe('thứ tự trong cùng một ngày (ADR 0003)', () => {
    it('Lần nhập cầu tính trước Buổi chơi cùng ngày dù Buổi chơi được tạo trước', () => {
      const group = aGroup({ shuttleCount: 2, shuttleValue: 30_000 })
        .session({ id: 's1', date: '2026-02-01', shuttlesUsed: 10 })
        .purchase({ id: 'p1', date: '2026-02-01', tubes: 1, amount: 240_000 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.history.map((e) => e.kind)).toEqual(['opening', 'purchase', 'session'])
      const session = sessionEntry(shuttleStock, 's1')
      expect(session).toMatchObject({ shortage: 0, count: 4 })
      expect(session.unitCost).toBeCloseTo(270_000 / 14, 6)
    })

    it('hai Buổi chơi cùng ngày xếp theo thời điểm tạo: Buổi chơi tạo sau mới dùng quá Kho cầu', () => {
      const group = aGroup({ shuttleCount: 10, shuttleValue: 200_000 })
        .session({ id: 'sau', date: '2026-02-01', shuttlesUsed: 6, createdAt: 2_000 })
        .session({ id: 'truoc', date: '2026-02-01', shuttlesUsed: 6, createdAt: 1_000 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.history.slice(1)).toMatchObject([
        { sessionId: 'truoc', shortage: 0, count: 4 },
        { sessionId: 'sau', shortage: 2, count: -2 },
      ])
    })

    it('Mở sổ tính trước Lần nhập cầu cùng ngày', () => {
      const group = aGroup({ date: '2026-01-01', shuttleCount: 12, shuttleValue: 240_000 })
        .purchase({ date: '2026-01-01', tubes: 1, amount: 360_000 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.history.map((e) => e.kind)).toEqual(['opening', 'purchase'])
      expect(shuttleStock.averageCost).toBe(25_000)
    })
  })

  describe('Kho cầu về 0 hoặc âm', () => {
    it('Kho cầu về 0 thì giữ Giá bình quân gần nhất; nhập lại thì giá tính từ Lần nhập cầu mới', () => {
      const group = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ date: '2026-01-05', shuttlesUsed: 12 })
        .build()
      const emptied = deriveLedger(group, ASOF).shuttleStock

      expect(emptied.count).toBe(0)
      expect(emptied.averageCost).toBe(20_000)

      const restocked = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ date: '2026-01-05', shuttlesUsed: 12 })
        .purchase({ date: '2026-01-10', tubes: 2, amount: 720_000 })
        .session({ id: 's2', date: '2026-01-12', shuttlesUsed: 3 })
        .build()
      const { shuttleStock } = deriveLedger(restocked, ASOF)

      expect(shuttleStock.count).toBe(21)
      expect(shuttleStock.averageCost).toBe(30_000)
      expect(shuttleStock.history.at(-1)).toMatchObject({ sessionId: 's2', unitCost: 30_000, shortage: 0 })
    })

    it('dùng quá Kho cầu: cảnh báo số quả thiếu, Kho cầu âm và giữ giá gần nhất', () => {
      const group = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ id: 's1', date: '2026-01-05', shuttlesUsed: 15 })
        .session({ id: 's2', date: '2026-01-08', shuttlesUsed: 2 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.history.slice(1)).toEqual([
        { kind: 'session', sessionId: 's1', date: '2026-01-05', change: -15, count: -3, averageCost: 20_000, unitCost: 20_000, shortage: 3 },
        { kind: 'session', sessionId: 's2', date: '2026-01-08', change: -2, count: -5, averageCost: 20_000, unitCost: 20_000, shortage: 2 },
      ])
      expect(shuttleStock.count).toBe(-5)
      expect(shuttleStock.averageCost).toBe(20_000)
    })

    it('Kho cầu âm rồi nhập lại: Giá bình quân lấy theo giá của Lần nhập cầu mới', () => {
      const group = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ date: '2026-01-05', shuttlesUsed: 15 })
        .purchase({ date: '2026-01-10', tubes: 2, amount: 600_000 })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.count).toBe(21)
      expect(shuttleStock.averageCost).toBe(25_000)
    })

    it('Buổi chơi dùng cầu khi chưa từng có giá: không có giá cho Buổi chơi, cả Kho cầu thiếu', () => {
      const group = aGroup().session({ id: 's1', date: '2026-01-05', shuttlesUsed: 3 }).build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.history[1]).toMatchObject({ sessionId: 's1', unitCost: null, shortage: 3, count: -3 })
      expect(shuttleStock.averageCost).toBeNull()
    })
  })

  describe('Chưa chốt cầu', () => {
    it('Buổi chơi Chưa chốt cầu không trừ Kho cầu và không có trong lịch sử Kho cầu', () => {
      const group = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ id: 's1', date: '2026-01-05' })
        .build()

      const { shuttleStock } = deriveLedger(group, ASOF)

      expect(shuttleStock.count).toBe(12)
      expect(shuttleStock.history.map((e) => e.kind)).toEqual(['opening'])
    })

    it('Chốt cầu thì Buổi chơi bắt đầu trừ Kho cầu', () => {
      const builder = aGroup({ shuttleCount: 12, shuttleValue: 240_000 }).session({ id: 's1', date: '2026-01-05' })
      builder.updateSession('s1', { shuttlesUsed: 5 })

      const { shuttleStock } = deriveLedger(builder.build(), ASOF)

      expect(shuttleStock.count).toBe(7)
      expect(shuttleStock.history.at(-1)).toMatchObject({ sessionId: 's1', change: -5 })
    })
  })

  describe('sửa hoặc xoá bản ghi cũ', () => {
    const builder = () =>
      aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .purchase({ id: 'p1', date: '2026-01-10', tubes: 1, amount: 240_000 })
        .session({ id: 's1', date: '2026-01-12', shuttlesUsed: 10 })
        .purchase({ id: 'p2', date: '2026-01-15', tubes: 1, amount: 360_000 })
        .session({ id: 's2', date: '2026-01-20', shuttlesUsed: 20 })

    it('trước khi sửa', () => {
      const { shuttleStock } = deriveLedger(builder().build(), ASOF)

      // 24 quả × 20.000; dùng 10; còn 14 × 20.000 + 360.000 cho 26 quả.
      expect(shuttleStock.count).toBe(6)
      expect(shuttleStock.averageCost).toBeCloseTo(640_000 / 26, 6)
      expect(shuttleStock.history.map((e) => (e.kind === 'session' ? e.shortage : 0))).toEqual([0, 0, 0, 0, 0])
    })

    it('sửa tổng tiền của Lần nhập cầu cũ làm Giá bình quân mọi Buổi chơi sau đó tính lại', () => {
      const { shuttleStock } = deriveLedger(builder().updatePurchase('p1', { amount: 480_000 }).build(), ASOF)

      // 12 × 20.000 + 480.000 = 720.000 cho 24 quả = 30.000.
      const s1 = sessionEntry(shuttleStock, 's1')
      expect(s1.unitCost).toBe(30_000)
      const expected = (14 * 30_000 + 360_000) / 26
      const s2 = sessionEntry(shuttleStock, 's2')
      expect(s2.unitCost).toBeCloseTo(expected, 6)
      expect(shuttleStock.averageCost).toBeCloseTo(expected, 6)
    })

    it('sửa số Ống cầu của Lần nhập cầu cũ làm số quả mọi bước sau đó tính lại', () => {
      const { shuttleStock } = deriveLedger(builder().updatePurchase('p1', { tubes: 2 }).build(), ASOF)

      expect(shuttleStock.history.map((e) => e.count)).toEqual([12, 36, 26, 38, 18])
    })

    it('xoá Lần nhập cầu cũ làm Kho cầu thiếu ở Buổi chơi sau đó', () => {
      const { shuttleStock } = deriveLedger(builder().removePurchase('p1').build(), ASOF)

      expect(shuttleStock.history.map((e) => e.count)).toEqual([12, 2, 14, -6])
      const s2 = sessionEntry(shuttleStock, 's2')
      expect(s2.shortage).toBe(6)
      // Còn 2 × 20.000 + 360.000 cho 14 quả.
      expect(s2.unitCost).toBeCloseTo(400_000 / 14, 6)
    })

    it('sửa ngày Lần nhập cầu sang sau Buổi chơi: Buổi chơi đó chỉ còn số cầu trước lần nhập', () => {
      const { shuttleStock } = deriveLedger(builder().updatePurchase('p1', { date: '2026-01-13' }).build(), ASOF)

      const s1 = sessionEntry(shuttleStock, 's1')
      expect(s1).toMatchObject({ shortage: 0, count: 2 })
      expect(shuttleStock.history.map((e) => e.kind)).toEqual(['opening', 'session', 'purchase', 'purchase', 'session'])
    })

    it('xoá Buổi chơi trả lại số quả cho Kho cầu', () => {
      const { shuttleStock } = deriveLedger(builder().removeSession('s1').build(), ASOF)

      expect(shuttleStock.count).toBe(16)
    })
  })

  describe('asOf', () => {
    it('Kho cầu hiện tại và lịch sử chỉ tính đến ngày asOf', () => {
      const group = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ date: '2026-01-05', shuttlesUsed: 4 })
        .purchase({ date: '2026-01-10', tubes: 1, amount: 360_000 })
        .build()

      const before = deriveLedger(group, '2026-01-09').shuttleStock
      const onDay = deriveLedger(group, '2026-01-10').shuttleStock

      expect(before.count).toBe(8)
      expect(before.averageCost).toBe(20_000)
      expect(before.history.map((e) => e.kind)).toEqual(['opening', 'session'])
      expect(onDay.count).toBe(20)
    })
  })

  describe('asOf mặc định', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it('không truyền asOf thì tính đến hôm nay theo giờ Việt Nam', () => {
      vi.useFakeTimers()
      // 18:30 UTC ngày 31/3 là 01:30 sáng 1/4 ở Việt Nam.
      vi.setSystemTime(new Date('2026-03-31T18:30:00Z'))
      const group = aGroup({ shuttleCount: 12, shuttleValue: 240_000 })
        .session({ date: '2026-04-01', shuttlesUsed: 2 })
        .build()

      const ledger = deriveLedger(group)

      expect(ledger.asOf).toBe('2026-04-01')
      expect(ledger.shuttleStock.count).toBe(10)
    })
  })
})

describe('Quy số quả ra Ống cầu và quả lẻ', () => {
  it('chia số quả thành số Ống cầu (12 quả) và số quả lẻ còn lại', () => {
    expect(splitIntoTubes(30)).toEqual({ tubes: 2, looseShuttles: 6 })
  })

  it('số quả chia hết cho 12 thì không có quả lẻ', () => {
    expect(splitIntoTubes(24)).toEqual({ tubes: 2, looseShuttles: 0 })
  })

  it('ít hơn một Ống cầu thì chỉ có quả lẻ', () => {
    expect(splitIntoTubes(5)).toEqual({ tubes: 0, looseShuttles: 5 })
    expect(splitIntoTubes(0)).toEqual({ tubes: 0, looseShuttles: 0 })
  })

  it('Kho cầu âm: cả số Ống cầu và số quả lẻ mang dấu âm', () => {
    expect(splitIntoTubes(-14)).toEqual({ tubes: -1, looseShuttles: -2 })
  })
})
