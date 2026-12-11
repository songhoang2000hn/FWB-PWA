import type { IsoDate, YearMonth } from './types'

const vietnamDate = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Ho_Chi_Minh',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Ngày hôm nay theo giờ Việt Nam, dạng `YYYY-MM-DD`. */
export function todayInVietnam(now: Date = new Date()): IsoDate {
  return vietnamDate.format(now)
}

/** Tháng ngay sau `month` (`YYYY-MM`). */
export function nextMonth(month: YearMonth): YearMonth {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return m === 12 ? `${year + 1}-01` : `${year}-${String(m + 1).padStart(2, '0')}`
}

/** Các tháng từ `from` đến `to`, tính cả hai đầu; rỗng khi `from` sau `to`. */
export function monthsBetween(from: YearMonth, to: YearMonth): YearMonth[] {
  const months: YearMonth[] = []
  for (let m = from; m <= to; m = nextMonth(m)) months.push(m)
  return months
}

/** Tháng ngay trước `month` (`YYYY-MM`). */
export function previousMonth(month: YearMonth): YearMonth {
  const [year, m] = month.split('-').map(Number) as [number, number]
  return m === 1 ? `${year - 1}-12` : `${year}-${String(m - 1).padStart(2, '0')}`
}
