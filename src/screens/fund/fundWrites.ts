// Ghi Giao dịch khác và Điều chỉnh của Nhóm đang mở. Không chờ server (có thể đang offline): thay
// đổi hiện ngay từ bộ nhớ đệm, chỉ báo lỗi khi server từ chối.
import { useMemo } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { dataLayer, type RecordInput } from '../../data'
import type { Adjustment, OtherTransaction } from '../../domain'
import { useToast } from '../../ui'

export type OtherTransactionInput = RecordInput<OtherTransaction>
export type AdjustmentInput = RecordInput<Adjustment>

export interface FundWrites {
  /** Ghi Giao dịch khác mới; trả về `id` ngay (kể cả khi offline). */
  createOtherTransaction(input: OtherTransactionInput): string
  /** Ghi đè mọi thông tin của Giao dịch khác (form sửa). */
  updateOtherTransaction(transactionId: string, input: OtherTransactionInput): void
  removeOtherTransaction(transactionId: string): void
  /** Ghi Điều chỉnh từ Kiểm quỹ; trả về `id` ngay. */
  createAdjustment(input: AdjustmentInput): string
  removeAdjustment(adjustmentId: string): void
}

/** Các thao tác ghi Giao dịch khác và Điều chỉnh của Nhóm đang mở (dùng trong khung Nhóm). */
export function useFundWrites(): FundWrites {
  const { group } = useCurrentGroup()
  const toast = useToast()
  const groupId = group.id

  return useMemo(() => {
    const failed = (what: string) => () => toast(`Không lưu được ${what} lên máy chủ.`)
    const removeFailed = (what: string) => () => toast(`Không xoá được ${what} trên máy chủ.`)
    return {
      createOtherTransaction(input) {
        const { id, committed } = dataLayer.otherTransactions.create(groupId, input)
        committed.catch(failed('Giao dịch khác'))
        return id
      },
      updateOtherTransaction(transactionId, input) {
        dataLayer.otherTransactions.update(groupId, transactionId, input).catch(failed('Giao dịch khác'))
      },
      removeOtherTransaction(transactionId) {
        dataLayer.otherTransactions.remove(groupId, transactionId).catch(removeFailed('Giao dịch khác'))
      },
      createAdjustment(input) {
        const { id, committed } = dataLayer.adjustments.create(groupId, input)
        committed.catch(failed('Điều chỉnh'))
        return id
      },
      removeAdjustment(adjustmentId) {
        dataLayer.adjustments.remove(groupId, adjustmentId).catch(removeFailed('Điều chỉnh'))
      },
    } satisfies FundWrites
  }, [groupId, toast])
}
