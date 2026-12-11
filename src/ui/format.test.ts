import { describe, expect, it } from 'vitest'
import {
  appendThousand,
  formatDate,
  formatDayMonth,
  formatMonth,
  formatNumber,
  formatSignedVnd,
  formatTubes,
  formatVnd,
  formatWeekday,
  parseMoneyInput,
} from './format'

describe('Định dạng tiền', () => {
  it('phân cách hàng nghìn bằng dấu chấm và thêm đ', () => {
    expect(formatVnd(120_000)).toBe('120.000đ')
    expect(formatVnd(1_234_567)).toBe('1.234.567đ')
    expect(formatVnd(0)).toBe('0đ')
    expect(formatVnd(999)).toBe('999đ')
  })

  it('số âm dùng dấu trừ', () => {
    expect(formatVnd(-833)).toBe('−833đ')
    expect(formatNumber(-1_500_000)).toBe('−1.500.000')
  })

  it('làm tròn số lẻ khi hiển thị', () => {
    expect(formatVnd(27_083.33)).toBe('27.083đ')
  })

  it('dòng thu chi luôn có dấu', () => {
    expect(formatSignedVnd(50_000)).toBe('+50.000đ')
    expect(formatSignedVnd(-50_000)).toBe('−50.000đ')
    expect(formatSignedVnd(0)).toBe('0đ')
  })
})

describe('Định dạng ngày tháng', () => {
  it('ngày kiểu Việt Nam', () => {
    expect(formatDate('2026-12-01')).toBe('01/12/2026')
    expect(formatDayMonth('2026-12-01')).toBe('01/12')
  })

  it('thứ trong tuần', () => {
    expect(formatWeekday('2026-12-11')).toBe('T6')
    expect(formatWeekday('2026-12-13')).toBe('CN')
    expect(formatWeekday('2026-12-14')).toBe('T2')
  })

  it('tháng', () => {
    expect(formatMonth('2026-01')).toBe('Tháng 1/2026')
    expect(formatMonth('2026-12')).toBe('Tháng 12/2026')
  })
})

describe('Ô nhập tiền', () => {
  it('bỏ dấu chấm và chữ đ khi đọc số', () => {
    expect(parseMoneyInput('120.000')).toBe(120_000)
    expect(parseMoneyInput('1.200.000đ')).toBe(1_200_000)
    expect(parseMoneyInput('')).toBeNull()
    expect(parseMoneyInput('đ')).toBeNull()
    expect(parseMoneyInput('0')).toBe(0)
    expect(parseMoneyInput('007')).toBe(7)
  })

  it('gõ nhanh nghìn đồng bằng chữ k', () => {
    expect(parseMoneyInput('120k')).toBe(120_000)
    expect(parseMoneyInput('2kk')).toBe(2_000_000)
  })

  it('giới hạn 12 chữ số', () => {
    expect(parseMoneyInput('1234567890123456')).toBe(123_456_789_012)
  })

  it('nút 000 nhân số đang có với 1.000', () => {
    expect(appendThousand(120)).toBe(120_000)
    expect(appendThousand(null)).toBeNull()
    expect(appendThousand(0)).toBe(0)
    expect(appendThousand(123_456_789_012)).toBe(123_456_789_012)
  })
})

describe('Định dạng số quả quy ra Ống cầu', () => {
  it('hiện số Ống cầu và số quả lẻ', () => {
    expect(formatTubes(30)).toBe('2 ống + 6 quả')
    expect(formatTubes(1218)).toBe('101 ống + 6 quả')
  })

  it('bỏ phần bằng 0', () => {
    expect(formatTubes(24)).toBe('2 ống')
    expect(formatTubes(5)).toBe('5 quả')
    expect(formatTubes(0)).toBe('0 quả')
  })

  it('Kho cầu âm: hiện số quả còn thiếu', () => {
    expect(formatTubes(-14)).toBe('thiếu 14 quả')
  })
})
