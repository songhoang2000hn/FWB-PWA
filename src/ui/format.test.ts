import { describe, expect, it } from 'vitest'
import {
  appendThousand,
  formatDate,
  formatDateOf,
  formatDayMonth,
  formatMonth,
  formatNumber,
  formatRelativeTime,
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

describe('Thời điểm gần đây (giờ Việt Nam)', () => {
  // 12/12/2026 15:00 giờ Việt Nam.
  const now = Date.UTC(2026, 11, 12, 8, 0)
  const at = (iso: string) => Date.parse(iso)

  it('dưới 1 phút là "Vừa xong", dưới 1 giờ ghi số phút', () => {
    expect(formatRelativeTime(now - 20_000, now)).toBe('Vừa xong')
    expect(formatRelativeTime(now - 5 * 60_000, now)).toBe('5 phút trước')
    expect(formatRelativeTime(now - 59 * 60_000, now)).toBe('59 phút trước')
  })

  it('trong hôm nay ghi giờ phút, hôm qua ghi "Hôm qua", năm nay ghi ngày tháng kèm giờ, năm khác thêm năm', () => {
    expect(formatRelativeTime(at('2026-12-12T07:30:00+07:00'), now)).toBe('07:30')
    expect(formatRelativeTime(at('2026-12-11T20:15:00+07:00'), now)).toBe('Hôm qua 20:15')
    expect(formatRelativeTime(at('2026-12-09T18:42:00+07:00'), now)).toBe('09/12 18:42')
    expect(formatRelativeTime(at('2025-12-09T18:42:00+07:00'), now)).toBe('09/12/2025 18:42')
  })

  it('đúng 1 giờ trước là giờ phút; mốc ngày theo giờ Việt Nam, qua năm mới', () => {
    expect(formatRelativeTime(now - 60 * 60_000, now)).toBe('14:00')
    // Lúc 00:10 ngày 01/01/2027: tối 31/12 là "Hôm qua", tối 30/12 đã là năm khác.
    const newYear = at('2027-01-01T00:10:00+07:00')
    expect(formatRelativeTime(at('2027-01-01T00:05:00+07:00'), newYear)).toBe('5 phút trước')
    expect(formatRelativeTime(at('2026-12-31T22:00:00+07:00'), newYear)).toBe('Hôm qua 22:00')
    expect(formatRelativeTime(at('2026-12-30T22:00:00+07:00'), newYear)).toBe('30/12/2026 22:00')
  })

  it('ngày theo giờ Việt Nam, kể cả khi giờ UTC còn ở hôm trước', () => {
    expect(formatDateOf(at('2026-12-11T18:00:00Z'))).toBe('12/12/2026')
  })
})
