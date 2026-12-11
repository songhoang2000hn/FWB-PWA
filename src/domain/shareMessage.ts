// Văn bản Phần chia của một Buổi chơi để dán vào nhóm chat (spec #1, user story 57).
// Theo mẫu tin nhắn trong prototype đã thống nhất với Thủ quỹ: số tiền viết gọn theo nghìn đồng ("120k").

import type { SessionResult } from './ledger'
import type { IsoDate, Player } from './types'

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7']

/**
 * Ví dụ: `Buổi T7 10/01 · 18:30–20:30: sân 300k, 6 quả cầu, Nước 60k. 3 người, mỗi người 160k. Khách: Dũng 170k, Em 160k.`
 * Ngày kèm Giờ chơi, viết như tên Buổi chơi trong app. Liệt kê Khách có số tiền phải trả; Buổi chơi Chưa chốt cầu được ghi rõ là tạm tính.
 */
export function shareMessage(result: SessionResult, players: readonly Player[]): string {
  const nameOf = (playerId: string) => players.find((p) => p.id === playerId)?.name ?? playerId

  const costs = [`sân ${thousands(result.courtFee)}`]
  if (!result.unsettled) costs.push(`${result.shuttlesUsed} quả cầu`)
  for (const c of result.sharedCosts) costs.push(`${c.description} ${thousands(c.amount)}`)
  const when = `${weekday(result.date)} ${dayMonth(result.date)} · ${result.playTime.start}–${result.playTime.end}`
  let message = `Buổi ${when}: ${costs.join(', ')}.`

  if (result.splitCount === 0) return `${message} Không có ai trong Mẫu số chia.`

  message += ` ${result.splitCount} người, mỗi người ${thousands(result.baseShare)}`
  message += result.unsettled ? ' (tạm tính, chưa gồm cầu).' : '.'

  const guests = result.shares.filter((s) => s.role === 'guest' && s.amountDue > 0)
  if (guests.length > 0) {
    message += ` Khách: ${guests.map((s) => `${nameOf(s.playerId)} ${thousands(s.amountDue)}`).join(', ')}.`
  }
  return message
}

function weekday(date: IsoDate): string {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]
}

function dayMonth(date: IsoDate): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`
}

/** Số tiền theo nghìn đồng, kiểu Việt Nam: 1.250.500 → "1.250,5k". */
function thousands(amount: number): string {
  const tenths = Math.round(amount / 100)
  const whole = Math.trunc(tenths / 10)
  const fraction = Math.abs(tenths % 10)
  const grouped = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${grouped}${fraction ? `,${fraction}` : ''}k`
}
