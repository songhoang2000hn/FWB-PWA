import { describe, expect, it } from 'vitest'
import { cashCountAdjustment, deriveLedger, type FundState, type GroupData } from './index'
import { absentNotCounted, aGroup, present } from './testing/groupBuilder'

function fundOf(group: GroupData, asOf: string): FundState {
  return deriveLedger(group, asOf).fund
}

/** Dòng sổ rút gọn: [ngày, loại, mã bản ghi gốc, số tiền, Số dư sau dòng]. */
function rows(fund: FundState) {
  return fund.entries.map((e) => [e.date, e.kind, e.sourceId, e.amount, e.balanceAfter])
}

/**
 * Một tháng đầy đủ. Tiền mặt thực tế:
 * - Mở sổ 1.000.000đ, Kho cầu rỗng.
 * - 02/03 mua 2 Ống cầu 600.000đ (Giá bình quân 25.000đ).
 * - 03/03 Buổi chơi s1: Tiền sân 200.000đ, Chi phí chung 20.000đ, 4 quả cầu (100.000đ).
 *   An, Bình (Thành viên cố định), Cường (Khách, đã trả), Dũng (Khách, chưa trả); Phần chia 80.000đ.
 * - 05/03 An đóng Phí tháng 100.000đ; Bình chưa đóng.
 * - 10/03 Buổi chơi s2: Tiền sân 200.000đ, 8 quả; An có Chi phí riêng 30.000đ (đã hoàn lại);
 *   Cường đã trả Phần chia 200.000đ.
 * - 15/03 Tài trợ 500.000đ; 16/03 mua lưới 150.000đ.
 * - 20/03 Kiểm quỹ thiếu 5.000đ → Điều chỉnh −5.000đ.
 * - 25/03 Buổi chơi s3 tạo trước, Chưa chốt cầu, Tiền sân 200.000đ.
 */
function aMonth() {
  return aGroup({ date: '2026-03-01', balance: 1_000_000 })
    .member('An', '2026-03')
    .member('Bình', '2026-03')
    .player('Cường')
    .player('Dũng')
    .monthlyFee('2026-03', 100_000, { An: '2026-03-05' })
    .purchase({ id: 'p1', date: '2026-03-02', tubes: 2, amount: 600_000 })
    .session({
      id: 's1',
      date: '2026-03-03',
      courtFee: 200_000,
      shuttlesUsed: 4,
      sharedCosts: [{ description: 'Nước', amount: 20_000 }],
      participants: [present('An'), present('Bình'), present('Cường', { paid: true }), present('Dũng')],
    })
    .session({
      id: 's2',
      date: '2026-03-10',
      courtFee: 200_000,
      shuttlesUsed: 8,
      participants: [
        present('An', { paid: true, personalCosts: [{ description: 'Cuốn cán', amount: 30_000 }] }),
        present('Cường', { paid: true }),
      ],
    })
    .income({ id: 't1', date: '2026-03-15', amount: 500_000, description: 'Tài trợ' })
    .expense({ id: 't2', date: '2026-03-16', amount: 150_000, description: 'Mua lưới' })
    .adjustment({ id: 'a1', date: '2026-03-20', amount: -5_000 })
    .session({ id: 's3', date: '2026-03-25', courtFee: 200_000, participants: [present('An')] })
}

describe('Quỹ: dòng sổ và Số dư', () => {
  it('Mở sổ rỗng: không có dòng sổ, Số dư bằng Số dư mở sổ', () => {
    const fund = fundOf(aGroup({ date: '2026-03-01', balance: 1_500_000 }).build(), '2026-03-20')

    expect(fund.balance).toBe(1_500_000)
    expect(fund.entries).toEqual([])
    expect(fund.warnings).toEqual([])
  })

  it('một tháng đầy đủ: Số dư sau mỗi dòng bằng tiền mặt thực có', () => {
    const fund = fundOf(aMonth().build(), '2026-03-21')

    expect(rows(fund)).toEqual([
      ['2026-03-02', 'shuttlePurchase', 'p1', -600_000, 400_000],
      ['2026-03-03', 'sessionExpense', 's1', -220_000, 180_000],
      ['2026-03-03', 'guestShare', 's1', 80_000, 260_000],
      ['2026-03-05', 'monthlyFee', '2026-03', 100_000, 360_000],
      ['2026-03-10', 'sessionExpense', 's2', -230_000, 130_000],
      ['2026-03-10', 'personalCostReimbursement', 's2', 30_000, 160_000],
      ['2026-03-10', 'guestShare', 's2', 200_000, 360_000],
      ['2026-03-15', 'otherTransaction', 't1', 500_000, 860_000],
      ['2026-03-16', 'otherTransaction', 't2', -150_000, 710_000],
      ['2026-03-20', 'adjustment', 'a1', -5_000, 705_000],
    ])
    expect(fund.balance).toBe(705_000)
  })

  it('dòng sổ mang tham chiếu đến bản ghi gốc và chi tiết cần cho Thủ quỹ đối chiếu', () => {
    const { entries } = fundOf(aMonth().build(), '2026-03-21')

    expect(entries.find((e) => e.kind === 'monthlyFee')).toMatchObject({ sourceId: '2026-03', month: '2026-03', playerId: 'An' })
    expect(entries.filter((e) => e.kind === 'guestShare').map((e) => [e.sourceId, e.playerId])).toEqual([
      ['s1', 'Cường'],
      ['s2', 'Cường'],
    ])
    expect(entries.find((e) => e.kind === 'personalCostReimbursement')).toMatchObject({ sourceId: 's2', playerId: 'An' })
    expect(entries.find((e) => e.kind === 'sessionExpense' && e.sourceId === 's2')).toMatchObject({
      courtFee: 200_000,
      sharedCost: 0,
      personalCost: 30_000,
    })
    expect(entries.find((e) => e.kind === 'otherTransaction')).toMatchObject({ description: 'Tài trợ' })
  })

  it('Buổi chơi không bao giờ chi tiền cầu; Lần nhập cầu là khoản chi', () => {
    const { entries } = fundOf(aMonth().build(), '2026-03-21')

    expect(entries.find((e) => e.kind === 'sessionExpense' && e.sourceId === 's1')).toMatchObject({
      amount: -220_000,
      courtFee: 200_000,
      sharedCost: 20_000,
      personalCost: 0,
    })
    expect(entries.find((e) => e.kind === 'shuttlePurchase')?.amount).toBe(-600_000)
  })

  it('Buổi chơi ngày tương lai không trừ Số dư hiện tại; tới ngày đó thì trừ', () => {
    const group = aMonth().build()

    expect(fundOf(group, '2026-03-24').balance).toBe(705_000)
    expect(fundOf(group, '2026-03-24').entries.some((e) => e.sourceId === 's3')).toBe(false)
    expect(fundOf(group, '2026-03-25').balance).toBe(505_000)
  })

  it('Buổi chơi Chưa chốt cầu vẫn chi Tiền sân, Chi phí chung, Chi phí riêng nhưng chưa thu của Khách', () => {
    const group = aGroup({ balance: 1_000_000 })
      .player('Cường')
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 200_000,
        sharedCosts: [{ description: 'Nước', amount: 20_000 }],
        participants: [present('Cường', { paid: true, personalCosts: [{ description: 'Cuốn cán', amount: 30_000 }] })],
      })
      .build()

    expect(rows(fundOf(group, '2026-01-31'))).toEqual([['2026-01-10', 'sessionExpense', 's1', -250_000, 750_000]])
  })

  it('Khách chưa trả và Chi phí riêng chưa hoàn lại không phải khoản thu', () => {
    const group = aGroup()
      .member('An', '2026-01')
      .player('Cường')
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 100_000,
        shuttlesUsed: 0,
        participants: [present('An', { personalCosts: [{ description: 'Nước', amount: 10_000 }] }), present('Cường')],
      })
      .build()

    expect(rows(fundOf(group, '2026-01-31'))).toEqual([['2026-01-10', 'sessionExpense', 's1', -110_000, -110_000]])
  })

  it('Khách Vắng, không trả nhưng có Chi phí riêng: hoàn lại là thu Chi phí riêng', () => {
    const group = aGroup()
      .player('Cường')
      .player('Dũng')
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 100_000,
        shuttlesUsed: 0,
        participants: [
          present('Dũng', { paid: true }),
          absentNotCounted('Cường', { paid: true, personalCosts: [{ description: 'Áo', amount: 50_000 }] }),
        ],
      })
      .build()

    expect(fundOf(group, '2026-01-31').entries.map((e) => [e.kind, 'playerId' in e ? e.playerId : null, e.amount])).toEqual([
      ['sessionExpense', null, -150_000],
      ['guestShare', 'Dũng', 100_000],
      ['personalCostReimbursement', 'Cường', 50_000],
    ])
  })

  it('Buổi chơi không có chi phí nào không thành dòng sổ', () => {
    const group = aGroup().member('An', '2026-01').session({ date: '2026-01-10', shuttlesUsed: 0, participants: [present('An')] }).build()

    expect(fundOf(group, '2026-01-31').entries).toEqual([])
  })

  it('Phí tháng đã đóng thu theo ngày đóng, theo mức Phí tháng hiệu lực của tháng đó', () => {
    const group = aGroup({ date: '2026-01-01' })
      .member('An', '2026-01')
      .monthlyFee('2026-01', 100_000)
      .monthlyFee('2026-02', null, { An: '2026-03-02' })
      .monthlyFee('2026-03', 120_000)
      .build()

    expect(rows(fundOf(group, '2026-03-01'))).toEqual([])
    expect(rows(fundOf(group, '2026-03-31'))).toEqual([['2026-03-02', 'monthlyFee', '2026-02', 100_000, 100_000]])
  })

  it('cùng ngày: Lần nhập cầu → Buổi chơi → các khoản khác, rồi theo thời điểm tạo (ADR 0003)', () => {
    const group = aGroup()
      .member('An', '2026-01')
      .income({ id: 't1', date: '2026-01-10', amount: 10_000 })
      .adjustment({ id: 'a1', date: '2026-01-10', amount: 1_000 })
      .monthlyFee('2026-01', 100_000, { An: '2026-01-10' })
      .session({ id: 's1', date: '2026-01-10', courtFee: 50_000, participants: [present('An')] })
      .purchase({ id: 'p1', date: '2026-01-10', tubes: 1, amount: 300_000 })
      .build()

    expect(fundOf(group, '2026-01-10').entries.map((e) => e.sourceId)).toEqual(['p1', 's1', 't1', 'a1', '2026-01'])
  })
})

describe('Quỹ: sửa, xoá bản ghi cũ', () => {
  it('sửa số tiền một Lần nhập cầu cũ làm Số dư các dòng sau tính lại', () => {
    const fund = fundOf(aMonth().updatePurchase('p1', { amount: 550_000 }).build(), '2026-03-21')

    // Giá bình quân giảm còn 550.000 / 24 nên Phần chia của Khách cũng giảm:
    // s1: (200.000 + 4 × 22.916,67 + 20.000) / 4 → 78.000đ; s2: (200.000 + 8 × 22.916,67) / 2 → 192.000đ.
    expect(fund.entries.map((e) => [e.amount, e.balanceAfter])).toEqual([
      [-550_000, 450_000],
      [-220_000, 230_000],
      [78_000, 308_000],
      [100_000, 408_000],
      [-230_000, 178_000],
      [30_000, 208_000],
      [192_000, 400_000],
      [500_000, 900_000],
      [-150_000, 750_000],
      [-5_000, 745_000],
    ])
    expect(fund.balance).toBe(745_000)
  })

  it('xoá một Buổi chơi cũ hoàn lại khoản chi và bỏ khoản thu của nó', () => {
    const fund = fundOf(aMonth().removeSession('s1').build(), '2026-03-21')

    expect(fund.entries.some((e) => e.sourceId === 's1')).toBe(false)
    expect(fund.balance).toBe(705_000 + 220_000 - 80_000)
  })

  it('bỏ đánh dấu Khách đã trả làm mất khoản thu', () => {
    const group = aMonth()
      .updateSession('s1', {
        participants: [present('An'), present('Bình'), present('Cường'), present('Dũng')],
      })
      .build()

    expect(fundOf(group, '2026-03-21').balance).toBe(705_000 - 80_000)
  })

  it('đổi ngày một Buổi chơi sang tương lai: Số dư hiện tại không còn trừ khoản chi đó', () => {
    const fund = fundOf(aMonth().updateSession('s2', { date: '2026-03-28' }).build(), '2026-03-21')

    expect(fund.balance).toBe(705_000 + 230_000 - 30_000 - 200_000)
  })
})

describe('Quỹ: cảnh báo về Phí tháng', () => {
  it('đánh dấu đã đóng cho người không phải Thành viên cố định: vẫn thu, kèm cảnh báo', () => {
    const group = aGroup()
      .member('An', '2026-01', '2026-01')
      .monthlyFee('2026-01', 100_000)
      .monthlyFee('2026-02', null, { An: '2026-02-05' })
      .build()

    const fund = fundOf(group, '2026-02-28')

    expect(rows(fund)).toEqual([['2026-02-05', 'monthlyFee', '2026-02', 100_000, 100_000]])
    expect(fund.warnings).toEqual([{ kind: 'monthlyFeePaidByNonMember', month: '2026-02', playerId: 'An' }])
  })

  it('đánh dấu đã đóng khi tháng chưa có mức Phí tháng: không thu, kèm cảnh báo', () => {
    const group = aGroup().member('An', '2026-01').monthlyFee('2026-01', null, { An: '2026-01-05' }).build()

    const fund = fundOf(group, '2026-01-31')

    expect(fund.entries).toEqual([])
    expect(fund.warnings).toEqual([{ kind: 'monthlyFeePaidWithoutFee', month: '2026-01', playerId: 'An' }])
  })
})

describe('Quỹ: tóm tắt thu/chi theo tháng', () => {
  it('tổng thu, tổng chi, chênh lệch và Số dư cuối tháng; mọi tháng từ tháng Mở sổ đến tháng chứa asOf', () => {
    const group = aMonth()
      .income({ date: '2026-05-02', amount: 40_000 })
      .expense({ date: '2026-05-03', amount: 15_000 })
      .income({ date: '2026-05-25', amount: 1_000_000 })
      .build()

    expect(fundOf(group, '2026-05-10').monthlySummaries).toEqual([
      { month: '2026-03', income: 910_000, expense: 1_405_000, net: -495_000, closingBalance: 505_000 },
      { month: '2026-04', income: 0, expense: 0, net: 0, closingBalance: 505_000 },
      { month: '2026-05', income: 40_000, expense: 15_000, net: 25_000, closingBalance: 530_000 },
    ])
  })

  it('tháng đang dở chỉ tính đến hết ngày asOf', () => {
    expect(fundOf(aMonth().build(), '2026-03-21').monthlySummaries).toEqual([
      { month: '2026-03', income: 910_000, expense: 1_205_000, net: -295_000, closingBalance: 705_000 },
    ])
  })
})

describe('Kiểm quỹ', () => {
  const group = aMonth().build()

  it('đếm được nhiều hơn Số dư: Điều chỉnh dương', () => {
    expect(cashCountAdjustment(group, '2026-03-16', 720_000)).toBe(10_000)
  })

  it('đếm được ít hơn Số dư: Điều chỉnh âm', () => {
    expect(cashCountAdjustment(group, '2026-03-16', 700_000)).toBe(-10_000)
  })

  it('khớp đúng: Điều chỉnh bằng 0 (không ghi)', () => {
    expect(cashCountAdjustment(group, '2026-03-16', 710_000)).toBe(0)
  })

  it('so với Số dư đến hết ngày Kiểm quỹ, gồm Điều chỉnh đã ghi trước đó trong ngày', () => {
    expect(cashCountAdjustment(group, '2026-03-20', 705_000)).toBe(0)
  })

  it('Buổi chơi sau ngày Kiểm quỹ không ảnh hưởng', () => {
    expect(cashCountAdjustment(group, '2026-03-24', 705_000)).toBe(0)
    expect(cashCountAdjustment(group, '2026-03-25', 505_000)).toBe(0)
  })

  it('ghi Điều chỉnh vừa tính thì Số dư khớp tiền mặt đếm được', () => {
    const amount = cashCountAdjustment(group, '2026-03-22', 690_000)
    const after = aMonth().adjustment({ date: '2026-03-22', amount }).build()

    expect(fundOf(after, '2026-03-22').balance).toBe(690_000)
  })
})
