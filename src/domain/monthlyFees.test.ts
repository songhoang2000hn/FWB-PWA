import { describe, expect, it } from 'vitest'
import { deriveLedger, effectiveMonthlyFee, type GroupData, type MonthState } from './index'
import { aGroup } from './testing/groupBuilder'

function monthOf(group: GroupData, month: string, asOf = '2026-12-31'): MonthState {
  const result = deriveLedger(group, asOf).months.find((m) => m.month === month)
  if (!result) throw new Error(`Không có tháng ${month}`)
  return result
}

describe('Mức Phí tháng hiệu lực', () => {
  const { monthlyFees } = aGroup()
    .monthlyFee('2026-02', 100_000)
    .monthlyFee('2026-03', null)
    .monthlyFee('2026-05', 120_000)
    .build()

  it('lấy mức được đặt cho chính tháng đó', () => {
    expect(effectiveMonthlyFee(monthlyFees, '2026-02')).toBe(100_000)
    expect(effectiveMonthlyFee(monthlyFees, '2026-05')).toBe(120_000)
  })

  it('tháng chưa đặt mức thì mặc định theo tháng gần nhất trước đó có mức', () => {
    expect(effectiveMonthlyFee(monthlyFees, '2026-03')).toBe(100_000)
    expect(effectiveMonthlyFee(monthlyFees, '2026-04')).toBe(100_000)
    expect(effectiveMonthlyFee(monthlyFees, '2027-01')).toBe(120_000)
  })

  it('không lấy mức của tháng sau; chưa có tháng nào trước đó có mức thì là null', () => {
    expect(effectiveMonthlyFee(monthlyFees, '2026-01')).toBeNull()
    expect(effectiveMonthlyFee([], '2026-01')).toBeNull()
  })
})

describe('Phí tháng theo tháng trong sổ', () => {
  const group = aGroup({ date: '2026-02-15' })
    .member('An', '2026-01')
    .player('Khách')
    .member('Bình', '2026-02', '2026-03')
    .monthlyFee('2026-02', 100_000, { An: '2026-02-20' })
    .monthlyFee('2026-03', 150_000, { Bình: '2026-03-05' })
    .build()

  it('có mọi tháng từ tháng Mở sổ đến hết tháng chứa asOf', () => {
    const months = deriveLedger(group, '2026-05-10').months.map((m) => m.month)
    expect(months).toEqual(['2026-02', '2026-03', '2026-04', '2026-05'])
  })

  it('kéo dài đến tháng muộn nhất có bản ghi Phí tháng khi tháng đó sau asOf', () => {
    const later = aGroup({ date: '2026-02-15' }).monthlyFee('2026-04', 100_000).build()
    expect(deriveLedger(later, '2026-02-20').months.map((m) => m.month)).toEqual(['2026-02', '2026-03', '2026-04'])
  })

  it('mỗi tháng có mức Phí tháng hiệu lực, Thành viên cố định theo thứ tự Danh bạ và trạng thái đóng', () => {
    expect(monthOf(group, '2026-02')).toEqual({
      month: '2026-02',
      fee: 100_000,
      members: [
        { playerId: 'An', paidOn: '2026-02-20' },
        { playerId: 'Bình', paidOn: null },
      ],
    })
    expect(monthOf(group, '2026-03')).toEqual({
      month: '2026-03',
      fee: 150_000,
      members: [
        { playerId: 'An', paidOn: null },
        { playerId: 'Bình', paidOn: '2026-03-05' },
      ],
    })
  })

  it('Rời nhóm: không còn trong danh sách Thành viên cố định từ tháng sau tháng kết thúc', () => {
    expect(monthOf(group, '2026-04')).toEqual({
      month: '2026-04',
      fee: 150_000,
      members: [{ playerId: 'An', paidOn: null }],
    })
  })

  it('tháng chưa từng có mức Phí tháng thì mức là null', () => {
    const noFee = aGroup().member('An', '2026-01').build()
    expect(monthOf(noFee, '2026-01').fee).toBeNull()
  })

  it('sửa mức Phí tháng của tháng cũ thì các tháng sau mặc định theo mức mới', () => {
    const edited = aGroup({ date: '2026-02-15' }).monthlyFee('2026-02', 80_000).build()
    expect(monthOf(edited, '2026-04').fee).toBe(80_000)
  })
})
