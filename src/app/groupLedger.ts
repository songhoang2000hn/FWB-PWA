// Hook dùng chung cho mọi màn hình trong một Nhóm: dữ liệu gốc từ lớp dữ liệu + trạng thái sổ đã
// tính bằng `deriveLedger` (memo hoá). UI chỉ hiển thị các con số này, không tự tính (ADR 0001).
import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { dataLayer, type Group } from '../data'
import { canWrite, deriveLedger, todayInVietnam, type GroupData, type GroupRole, type IsoDate, type LedgerState } from '../domain'

/** Một Nhóm đã tải: tài liệu Nhóm, dữ liệu gốc và trạng thái sổ tính đến hôm nay. */
export interface GroupLedger {
  group: Group
  data: GroupData
  ledger: LedgerState
  /** Hôm nay theo giờ Việt Nam: ngày `ledger` được tính đến. */
  today: IsoDate
}

export type GroupLedgerState =
  | { status: 'loading' }
  | { status: 'error'; error: Error }
  | ({ status: 'ready' } & GroupLedger)

const LOADING: GroupLedgerState = { status: 'loading' }

type Loaded = { group: Group; data: GroupData }
type SubscriptionState = { groupId: string; attempt: number } & ({ status: 'loading' } | { status: 'error'; error: Error } | { status: 'ready'; loaded: Loaded })

/**
 * Theo dõi toàn bộ dữ liệu gốc của Nhóm `groupId` và tính `deriveLedger` mỗi khi dữ liệu đổi
 * (hoặc sang ngày mới). Trả về trạng thái đang tải / lỗi / sẵn sàng.
 * Đổi `attempt` để đăng ký theo dõi lại sau khi gặp lỗi.
 */
export function useGroupLedger(groupId: string, attempt = 0): GroupLedgerState {
  const [state, setState] = useState<SubscriptionState>({ groupId, attempt, status: 'loading' })

  useEffect(
    () =>
      dataLayer.subscribeGroup(
        groupId,
        (loaded) => setState({ groupId, attempt, status: 'ready', loaded }),
        (error) => setState({ groupId, attempt, status: 'error', error }),
      ),
    [groupId, attempt],
  )

  const today = useToday()
  // Bỏ qua trạng thái của lần theo dõi trước (đã chuyển Nhóm hoặc đang thử lại, effect chưa kịp chạy).
  const current: SubscriptionState =
    state.groupId === groupId && state.attempt === attempt ? state : { groupId, attempt, status: 'loading' }
  const loaded = current.status === 'ready' ? current.loaded : null
  const ready = useMemo<GroupLedgerState | null>(
    () => loaded && { status: 'ready', group: loaded.group, data: loaded.data, ledger: deriveLedger(loaded.data, today), today },
    [loaded, today],
  )

  if (current.status === 'error') return { status: 'error', error: current.error }
  return ready ?? LOADING
}

/** Ngày hôm nay theo giờ Việt Nam; tự đổi khi qua nửa đêm (kiểm tra mỗi phút và khi quay lại app). */
export function useToday(): IsoDate {
  const [today, setToday] = useState(todayInVietnam)
  useEffect(() => {
    const refresh = () => setToday(todayInVietnam())
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  return today
}

/** Nhóm đang mở kèm vai trò của Tài khoản đang đăng nhập trong Nhóm đó. */
export interface CurrentGroup extends GroupLedger {
  /** Thủ quỹ ghi được sổ; Người xem chỉ xem (ADR 0010). Màn hình ẩn mọi thao tác ghi khi `!canWrite(role)`. */
  role: GroupRole
}

/** Nhóm đang mở, do khung Nhóm (`GroupShell`) cung cấp cho các tab và trang con. */
export const CurrentGroupContext = createContext<CurrentGroup | null>(null)

/**
 * Nhóm đang mở: `{ group, data, ledger, today, role }`. Dùng trong mọi màn hình bên trong khung Nhóm
 * (`/groups/:groupId/...`); khung đã lo trạng thái đang tải và lỗi.
 */
export function useCurrentGroup(): CurrentGroup {
  const value = useContext(CurrentGroupContext)
  if (!value) throw new Error('useCurrentGroup chỉ dùng được bên trong khung Nhóm.')
  return value
}

/**
 * Tài khoản đang đăng nhập ghi được sổ của Nhóm đang mở không (chỉ Thủ quỹ). Mọi nút thêm, sửa, xoá, đánh dấu
 * đã trả… dựa vào đây để ẩn với Người xem, không tự so `ownerId`.
 */
export function useCanWrite(): boolean {
  return canWrite(useCurrentGroup().role)
}
