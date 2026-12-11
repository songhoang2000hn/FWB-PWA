// Thu Công nợ: đánh dấu đã đóng / đã trả / đã hoàn lại cho các khoản Công nợ, bằng các thao tác ghi
// đã có của Phí tháng (#11) và Buổi chơi (#10).
import { useCallback } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import type { DebtItem, IsoDate } from '../../domain'
import { useMonthlyFeeWrites } from '../monthlyFees'
import { useSessionWrites } from '../sessions'

/**
 * Trả về hàm thu các khoản Công nợ `items`:
 * - Phí tháng chưa đóng → đánh dấu đã đóng vào ngày `paidOn`;
 * - Phần chia chưa trả của Khách, Chi phí riêng chưa hoàn lại → bật "đã trả" của Người tham gia
 *   (khoản thu ghi theo ngày Buổi chơi, ADR 0007).
 */
export function useCollectDebts(): (items: readonly DebtItem[], paidOn: IsoDate) => void {
  const { data } = useCurrentGroup()
  const feeWrites = useMonthlyFeeWrites()
  const sessionWrites = useSessionWrites()

  return useCallback(
    (items, paidOn) => {
      const paidBySession = new Map<string, Set<string>>()
      for (const item of items) {
        if (item.kind === 'monthlyFee') {
          feeWrites.markPaid(item.month, item.playerId, paidOn)
        } else {
          const players = paidBySession.get(item.sessionId) ?? new Set<string>()
          players.add(item.playerId)
          paidBySession.set(item.sessionId, players)
        }
      }
      for (const [sessionId, players] of paidBySession) {
        const session = data.sessions.find((s) => s.id === sessionId)
        if (!session) continue
        sessionWrites.updateParticipants(
          sessionId,
          session.participants.map((p) => (players.has(p.playerId) ? { ...p, paid: true } : p)),
        )
      }
    },
    [data.sessions, feeWrites, sessionWrites],
  )
}
