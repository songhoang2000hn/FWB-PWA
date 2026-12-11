import { describe, expect, it } from 'vitest'
import { deriveLedger, type GroupData, type PlayerDebt } from './index'
import { absentCounted, absentNotCounted, aGroup, present } from './testing/groupBuilder'

function debtsOf(group: GroupData, asOf: string): PlayerDebt[] {
  return deriveLedger(group, asOf).debts
}

function debtOf(group: GroupData, playerId: string, asOf: string): PlayerDebt | undefined {
  return debtsOf(group, asOf).find((d) => d.playerId === playerId)
}

describe('Công nợ: Phí tháng chưa đóng', () => {
  const group = aGroup({ date: '2026-01-10' })
    .member('An', '2026-01')
    .monthlyFee('2026-01', 100_000, { An: '2026-01-15' })
    .monthlyFee('2026-03', 120_000)
    .build()

  it('mỗi tháng chưa đóng đến hết tháng chứa asOf là một khoản nợ, theo mức Phí tháng hiệu lực', () => {
    expect(debtOf(group, 'An', '2026-03-01')).toEqual({
      playerId: 'An',
      total: 220_000,
      items: [
        { kind: 'monthlyFee', playerId: 'An', month: '2026-02', amount: 100_000 },
        { kind: 'monthlyFee', playerId: 'An', month: '2026-03', amount: 120_000 },
      ],
    })
  })

  it('tháng sau tháng chứa asOf chưa sinh nợ', () => {
    expect(debtOf(group, 'An', '2026-02-28')?.items.map((i) => i.kind === 'monthlyFee' && i.month)).toEqual([
      '2026-02',
    ])
  })

  it('đánh dấu đã đóng làm giảm nợ; bỏ đánh dấu thì nợ trở lại', () => {
    const paid = aGroup({ date: '2026-01-10' })
      .member('An', '2026-01')
      .monthlyFee('2026-01', 100_000, { An: '2026-01-15' })
      .build()
    expect(debtOf(paid, 'An', '2026-01-31')).toBeUndefined()

    const unpaid = aGroup({ date: '2026-01-10' }).member('An', '2026-01').monthlyFee('2026-01', 100_000).build()
    expect(debtOf(unpaid, 'An', '2026-01-31')?.total).toBe(100_000)
  })

  it('chỉ tính từ tháng Mở sổ trở đi', () => {
    const late = aGroup({ date: '2026-03-20' }).member('An', '2026-01').monthlyFee('2026-01', 100_000).build()
    expect(debtOf(late, 'An', '2026-03-31')?.items).toEqual([
      { kind: 'monthlyFee', playerId: 'An', month: '2026-03', amount: 100_000 },
    ])
  })

  it('tháng chưa có mức Phí tháng (kể cả tháng trước đó) không sinh nợ', () => {
    const noFee = aGroup().member('An', '2026-01').monthlyFee('2026-02', 100_000).build()
    expect(debtOf(noFee, 'An', '2026-02-28')?.items).toEqual([
      { kind: 'monthlyFee', playerId: 'An', month: '2026-02', amount: 100_000 },
    ])
  })

  it('Rời nhóm: vẫn nợ Phí tháng đến hết tháng cuối, sau đó không còn', () => {
    const left = aGroup().member('An', '2026-01', '2026-02').monthlyFee('2026-01', 100_000).build()
    expect(debtOf(left, 'An', '2026-06-30')?.items.map((i) => i.kind === 'monthlyFee' && i.month)).toEqual([
      '2026-01',
      '2026-02',
    ])
  })

  it('quay lại với Kỳ thành viên mới: nợ Phí tháng của Kỳ mới, không nợ những tháng ở giữa', () => {
    const back = aGroup()
      .member('An', '2026-01', '2026-01')
      .membership('An', '2026-04')
      .monthlyFee('2026-01', 100_000, { An: '2026-01-05' })
      .build()
    expect(debtOf(back, 'An', '2026-04-30')?.items).toEqual([
      { kind: 'monthlyFee', playerId: 'An', month: '2026-04', amount: 100_000 },
    ])
  })
})

describe('Công nợ của Buổi chơi', () => {
  // Kho cầu 12 quả, Giá bình quân 20.000đ.
  const base = () =>
    aGroup({ date: '2026-01-01', shuttleCount: 12, shuttleValue: 240_000 })
      .member('An', '2026-01')
      .player('Dũng')
      .player('Em')
      .player('Phúc')

  const settled = base()
    .session({
      id: 's1',
      date: '2026-01-10',
      courtFee: 200_000,
      shuttlesUsed: 2,
      participants: [
        present('An', { personalCosts: [{ description: 'Nước', amount: 15_000 }] }),
        present('Dũng'),
        absentCounted('Em'),
        absentNotCounted('Phúc', { personalCosts: [{ description: 'Cuốn cán', amount: 30_000 }] }),
      ],
    })
    .build()

  it('Khách trong Mẫu số chia nợ Phần chia; Thành viên cố định nợ Chi phí riêng chưa hoàn lại', () => {
    // (200.000 + 2 × 20.000) / 3 = 80.000đ mỗi người.
    expect(debtsOf(settled, '2026-01-31')).toEqual([
      {
        playerId: 'An',
        total: 15_000,
        items: [{ kind: 'personalCost', playerId: 'An', sessionId: 's1', date: '2026-01-10', amount: 15_000 }],
      },
      {
        playerId: 'Dũng',
        total: 80_000,
        items: [{ kind: 'guestShare', playerId: 'Dũng', sessionId: 's1', date: '2026-01-10', amount: 80_000 }],
      },
      {
        playerId: 'Em',
        total: 80_000,
        items: [{ kind: 'guestShare', playerId: 'Em', sessionId: 's1', date: '2026-01-10', amount: 80_000 }],
      },
      {
        playerId: 'Phúc',
        total: 30_000,
        items: [{ kind: 'personalCost', playerId: 'Phúc', sessionId: 's1', date: '2026-01-10', amount: 30_000 }],
      },
    ])
  })

  it('đánh dấu Khách đã trả và Thành viên cố định đã hoàn lại làm giảm nợ', () => {
    const paid = base()
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 200_000,
        shuttlesUsed: 2,
        participants: [
          present('An', { paid: true, personalCosts: [{ description: 'Nước', amount: 15_000 }] }),
          present('Dũng', { paid: true }),
          absentCounted('Em'),
        ],
      })
      .build()
    expect(debtsOf(paid, '2026-01-31').map((d) => d.playerId)).toEqual(['Em'])
  })

  it('Buổi chơi Chưa chốt cầu không sinh Công nợ, kể cả Chi phí riêng', () => {
    const unsettled = base()
      .session({
        id: 's1',
        date: '2026-01-10',
        courtFee: 200_000,
        participants: [present('An', { personalCosts: [{ description: 'Nước', amount: 15_000 }] }), present('Dũng')],
      })
      .build()
    expect(debtsOf(unsettled, '2026-01-31')).toEqual([])
  })

  it('Buổi chơi sau asOf chưa sinh Công nợ', () => {
    expect(debtsOf(settled, '2026-01-09')).toEqual([])
    expect(debtsOf(settled, '2026-01-10').map((d) => d.playerId)).toEqual(['An', 'Dũng', 'Em', 'Phúc'])
  })

  it('Rời nhóm rồi tham gia Buổi chơi thì nợ Phần chia như Khách', () => {
    const left = aGroup()
      .member('An', '2026-01', '2026-01')
      .player('Dũng')
      .session({
        id: 's1',
        date: '2026-02-03',
        courtFee: 100_000,
        shuttlesUsed: 0,
        participants: [present('An'), present('Dũng')],
      })
      .build()
    expect(debtOf(left, 'An', '2026-02-28')?.items).toEqual([
      { kind: 'guestShare', playerId: 'An', sessionId: 's1', date: '2026-02-03', amount: 50_000 },
    ])
  })
})

describe('Công nợ tổng hợp theo Người chơi', () => {
  it('gộp mọi loại khoản của một người, xếp theo thời gian', () => {
    const group = aGroup()
      .member('An', '2026-01', '2026-01')
      .player('Dũng')
      .monthlyFee('2026-01', 100_000)
      .session({
        id: 's1',
        date: '2026-01-20',
        courtFee: 100_000,
        shuttlesUsed: 0,
        participants: [present('An', { personalCosts: [{ description: 'Nước', amount: 10_000 }] }), present('Dũng')],
      })
      .session({
        id: 's2',
        date: '2026-02-03',
        courtFee: 100_000,
        shuttlesUsed: 0,
        participants: [present('An'), present('Dũng')],
      })
      .build()

    expect(debtOf(group, 'An', '2026-02-28')).toEqual({
      playerId: 'An',
      total: 160_000,
      items: [
        { kind: 'monthlyFee', playerId: 'An', month: '2026-01', amount: 100_000 },
        { kind: 'personalCost', playerId: 'An', sessionId: 's1', date: '2026-01-20', amount: 10_000 },
        { kind: 'guestShare', playerId: 'An', sessionId: 's2', date: '2026-02-03', amount: 50_000 },
      ],
    })
  })
})
