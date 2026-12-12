// Các tính năng của một Nhóm (trang Tính năng) và quy tắc ghim lối tắt lên Tổng quan.
// Thêm một tính năng: thêm một dòng vào `FEATURES`, đúng vị trí muốn hiện trong danh sách.
import { paths } from '../../app/routes'
import type { Group } from '../../data'
import type { IconName } from '../../ui'

export interface Feature {
  id: string
  icon: IconName
  /** Tên đầy đủ, hiện trên trang Tính năng. */
  title: string
  /** Nhãn ngắn trên chip lối tắt của Tổng quan. */
  short: string
  /**
   * Dòng phụ trên trang Tính năng; có thể theo dữ liệu của Nhóm (ví dụ QR Quỹ: Đã có / Chưa có) và theo việc
   * Tài khoản có ghi được không (Thủ quỹ hay Người xem).
   */
  subtitle: string | ((group: Group, canWrite: boolean) => string)
  path: (groupId: string) => string
  /** Chỉ Thủ quỹ thấy (trang sửa hoặc ghi: Sửa Nhóm, Kiểm quỹ, Tài khoản liên kết); Người xem không thấy. */
  treasurerOnly?: boolean
}

/** Id của QR Quỹ: chip lối tắt của nó mở thẳng QR toàn màn hình khi Nhóm đã có QR. */
export const FUND_QR_FEATURE = 'fundQr'

/** Theo thứ tự hiện trên trang Tính năng; lối tắt trên Tổng quan cũng theo thứ tự này. */
export const FEATURES: readonly Feature[] = [
  {
    id: 'groupSettings',
    icon: 'edit',
    title: 'Sửa Nhóm và Mở sổ',
    short: 'Sửa Nhóm',
    subtitle: 'Tên Nhóm, ngày Mở sổ, Số dư mở sổ, cầu ban đầu',
    path: paths.groupSettings,
    treasurerOnly: true,
  },
  {
    id: FUND_QR_FEATURE,
    icon: 'qr',
    title: 'QR Quỹ',
    short: 'QR Quỹ',
    subtitle: (group, canWrite) =>
      canWrite
        ? group.fundQr
          ? 'Đã có · xem, đổi hoặc xoá'
          : 'Chưa có · tải ảnh QR chuyển khoản lên'
        : group.fundQr
          ? 'Đã có · quét để chuyển tiền vào Quỹ'
          : 'Chưa có',
    path: paths.fundQr,
  },
  { id: 'roster', icon: 'users', title: 'Danh bạ', short: 'Danh bạ', subtitle: 'Thành viên cố định và Khách', path: paths.roster },
  { id: 'ledger', icon: 'list', title: 'Sổ', short: 'Sổ', subtitle: 'Toàn bộ khoản thu và chi của Quỹ', path: (id) => paths.ledger(id) },
  { id: 'debts', icon: 'alert', title: 'Công nợ', short: 'Công nợ', subtitle: 'Ai còn nợ Quỹ, nợ khoản gì', path: paths.debts },
  {
    id: 'otherTransactions',
    icon: 'swap',
    title: 'Giao dịch khác',
    short: 'Giao dịch',
    subtitle: 'Mua lưới, tài trợ…',
    path: paths.otherTransactions,
  },
  {
    id: 'cashCount',
    icon: 'cash',
    title: 'Kiểm quỹ',
    short: 'Kiểm quỹ',
    subtitle: 'Đối chiếu tiền mặt thực tế',
    path: paths.cashCount,
    treasurerOnly: true,
  },
  {
    id: 'accounts',
    icon: 'link',
    title: 'Tài khoản liên kết',
    short: 'Tài khoản',
    subtitle: 'Ai đang vào Nhóm, Lời mời đang chờ, mời người mới',
    path: paths.accounts,
    treasurerOnly: true,
  },
]

/** Số lối tắt ghim được tối đa trên Tổng quan (chưa kể chip "Tất cả"). */
export const MAX_PINNED = 4

/** Ghim sẵn khi máy chưa lưu lựa chọn nào (hoặc đọc lỗi). */
export const DEFAULT_PINNED: readonly string[] = ['roster', 'otherTransactions', FUND_QR_FEATURE]

/** Dòng phụ của một tính năng với Nhóm đang mở. */
export function featureSubtitle(feature: Feature, group: Group, canWrite = true): string {
  return typeof feature.subtitle === 'string' ? feature.subtitle : feature.subtitle(group, canWrite)
}

/** Các tính năng Tài khoản thấy được: Người xem (`canWrite` sai) không thấy tính năng chỉ dành cho Thủ quỹ. */
export function visibleFeatures(canWrite: boolean): Feature[] {
  return FEATURES.filter((feature) => canWrite || !feature.treasurerOnly)
}

/**
 * Chuẩn hoá danh sách ghim: bỏ id không có (tính năng đã bỏ, dữ liệu hỏng), bỏ trùng, xếp theo thứ tự
 * của `FEATURES`, giữ tối đa `MAX_PINNED` mục.
 */
export function normalizePinned(ids: readonly unknown[]): string[] {
  return FEATURES.filter((feature) => ids.includes(feature.id))
    .slice(0, MAX_PINNED)
    .map((feature) => feature.id)
}

/** Đọc danh sách ghim đã lưu (JSON). Chưa lưu, lỗi hoặc không phải mảng thì dùng mặc định. */
export function parsePinned(raw: string | null): string[] {
  if (raw === null) return normalizePinned(DEFAULT_PINNED)
  try {
    const value: unknown = JSON.parse(raw)
    return Array.isArray(value) ? normalizePinned(value) : normalizePinned(DEFAULT_PINNED)
  } catch {
    return normalizePinned(DEFAULT_PINNED)
  }
}

/** Ghim hoặc bỏ ghim một mục. Đã đủ `MAX_PINNED` mục thì không ghim thêm (`full`). */
export function togglePinned(pinned: readonly string[], id: string): { pinned: string[]; full: boolean } {
  if (pinned.includes(id)) return { pinned: pinned.filter((x) => x !== id), full: false }
  if (pinned.length >= MAX_PINNED) return { pinned: [...pinned], full: true }
  return { pinned: normalizePinned([...pinned, id]), full: false }
}

/** Các tính năng đang ghim, theo thứ tự của danh sách; Người xem (`canWrite` sai) không thấy mục chỉ của Thủ quỹ. */
export function pinnedFeatures(pinned: readonly string[], canWrite = true): Feature[] {
  return visibleFeatures(canWrite).filter((feature) => pinned.includes(feature.id))
}
