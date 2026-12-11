// Giờ chơi của Buổi chơi (GLOSSARY mục Giờ chơi): giờ bắt đầu và kết thúc trong ngày, phút cách nhau 15.
// Chỉ để hiển thị và xếp thứ tự; không ảnh hưởng Tiền sân, Phần chia hay thứ tự dòng sổ (ADR 0003).

import type { ClockTime, IsoDate, PlayTime, Session } from './types'

/** Giờ chơi khi chưa có gì để lấy theo: Nhóm chưa có Buổi chơi nào, hoặc Buổi chơi cũ chưa lưu Giờ chơi. */
export const DEFAULT_PLAY_TIME: PlayTime = { start: '18:30', end: '20:30' }

/** Các phút được chọn trong một giờ. */
export const PLAY_TIME_MINUTES = [0, 15, 30, 45] as const

const CLOCK_TIME = /^([01]\d|2[0-3]):(00|15|30|45)$/

/** `HH:mm` hợp lệ: giờ 00–23, phút 00/15/30/45. */
export function isClockTime(value: string): value is ClockTime {
  return CLOCK_TIME.test(value)
}

/** Lỗi của một Giờ chơi; `null` khi hợp lệ. */
export type PlayTimeProblem = 'invalidTime' | 'endNotAfterStart'

export function playTimeProblem(playTime: PlayTime): PlayTimeProblem | null {
  if (!isClockTime(playTime.start) || !isClockTime(playTime.end)) return 'invalidTime'
  // Cùng dạng `HH:mm` nên so sánh chuỗi đúng như so sánh giờ.
  if (playTime.end <= playTime.start) return 'endNotAfterStart'
  return null
}

/** Ghép giờ và phút thành `HH:mm`. */
export function clockTime(hour: number, minute: number): ClockTime {
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
}

/**
 * Giờ chơi mặc định cho một Buổi chơi mới vào ngày `date`: Giờ chơi của Buổi chơi gần nhất trước
 * ngày đó (cùng quy tắc với Tiền sân mặc định); chưa có Buổi chơi nào trước đó thì 18:30–20:30.
 */
export function defaultPlayTime(sessions: readonly Session[], date: IsoDate): PlayTime {
  return latestSessionBefore(sessions, date)?.playTime ?? DEFAULT_PLAY_TIME
}

/**
 * Buổi chơi gần nhất trước ngày `date` (Buổi chơi cùng ngày `date` không tính; ngày gần nhất có
 * nhiều Buổi chơi thì lấy Buổi chơi tạo sau cùng). `null` khi chưa có Buổi chơi nào trước đó.
 */
export function latestSessionBefore(sessions: readonly Session[], date: IsoDate): Session | null {
  let latest: Session | null = null
  for (const s of sessions) {
    if (s.date >= date) continue
    if (!latest || s.date > latest.date || (s.date === latest.date && s.createdAt > latest.createdAt)) latest = s
  }
  return latest
}

/**
 * Thứ tự hiển thị Buổi chơi, cũ trước: theo ngày, cùng ngày theo giờ bắt đầu, rồi theo thời điểm
 * tạo. Danh sách mới nhất trước thì đảo dấu. Không dùng cho thứ tự dòng sổ (ADR 0003).
 */
export function compareSessions(
  a: { date: IsoDate; playTime: PlayTime; createdAt?: number },
  b: { date: IsoDate; playTime: PlayTime; createdAt?: number },
): number {
  if (a.date !== b.date) return a.date < b.date ? -1 : 1
  if (a.playTime.start !== b.playTime.start) return a.playTime.start < b.playTime.start ? -1 : 1
  return (a.createdAt ?? 0) - (b.createdAt ?? 0)
}
