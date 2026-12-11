// Ghi Lần nhập cầu của Nhóm đang mở. Không chờ server (có thể đang offline): thay đổi hiện ngay từ bộ
// nhớ đệm, chỉ báo lỗi khi server từ chối.
import { useMemo } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { dataLayer, type RecordInput } from '../../data'
import type { ShuttlePurchase } from '../../domain'
import { useToast } from '../../ui'

export type ShuttlePurchaseInput = RecordInput<ShuttlePurchase>

export interface ShuttlePurchaseWrites {
  /** Ghi Lần nhập cầu mới; trả về `id` ngay (kể cả khi offline). */
  createPurchase(input: ShuttlePurchaseInput): string
  /** Ghi đè mọi thông tin của Lần nhập cầu (form sửa). */
  updatePurchase(purchaseId: string, input: ShuttlePurchaseInput): void
  removePurchase(purchaseId: string): void
}

/** Các thao tác ghi Lần nhập cầu của Nhóm đang mở (dùng trong khung Nhóm). */
export function useShuttlePurchaseWrites(): ShuttlePurchaseWrites {
  const { group } = useCurrentGroup()
  const toast = useToast()
  const groupId = group.id

  return useMemo(() => {
    const failed = () => toast('Không lưu được Lần nhập cầu lên máy chủ.')
    return {
      createPurchase(input) {
        const { id, committed } = dataLayer.shuttlePurchases.create(groupId, input)
        committed.catch(failed)
        return id
      },
      updatePurchase(purchaseId, input) {
        dataLayer.shuttlePurchases.update(groupId, purchaseId, input).catch(failed)
      },
      removePurchase(purchaseId) {
        dataLayer.shuttlePurchases.remove(groupId, purchaseId).catch(() => toast('Không xoá được Lần nhập cầu trên máy chủ.'))
      },
    } satisfies ShuttlePurchaseWrites
  }, [groupId, toast])
}
