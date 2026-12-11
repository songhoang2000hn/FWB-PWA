// Ghi Phí tháng của Nhóm đang mở. Không chờ server (có thể đang offline): thay đổi hiện ngay từ bộ
// nhớ đệm, chỉ báo lỗi khi server từ chối.
import { useMemo } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { dataLayer } from '../../data'
import type { IsoDate, Vnd, YearMonth } from '../../domain'
import { useToast } from '../../ui'

export interface MonthlyFeeWrites {
  /** Đặt mức Phí tháng cho `month`; `null` là bỏ mức riêng, lấy theo tháng trước. */
  setAmount(month: YearMonth, amount: Vnd | null): void
  /** Đánh dấu `playerId` đã đóng Phí tháng `month` vào ngày `paidOn` (ghi đè ngày cũ nếu có). */
  markPaid(month: YearMonth, playerId: string, paidOn: IsoDate): void
  /** Bỏ đánh dấu đã đóng. */
  unmarkPaid(month: YearMonth, playerId: string): void
}

/** Các thao tác ghi Phí tháng của Nhóm đang mở (dùng trong khung Nhóm). */
export function useMonthlyFeeWrites(): MonthlyFeeWrites {
  const { group } = useCurrentGroup()
  const toast = useToast()
  const groupId = group.id

  return useMemo(() => {
    const failed = () => toast('Không lưu được Phí tháng lên máy chủ.')
    return {
      setAmount(month, amount) {
        dataLayer.setMonthlyFeeAmount(groupId, month, amount).catch(failed)
      },
      markPaid(month, playerId, paidOn) {
        dataLayer.markMonthlyFeePaid(groupId, month, playerId, paidOn).catch(failed)
      },
      unmarkPaid(month, playerId) {
        dataLayer.unmarkMonthlyFeePaid(groupId, month, playerId).catch(failed)
      },
    } satisfies MonthlyFeeWrites
  }, [groupId, toast])
}
