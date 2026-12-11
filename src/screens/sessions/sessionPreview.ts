// Tính thử một Buổi chơi chưa lưu (form, sheet Chốt cầu) bằng chính `deriveLedger`: thay Buổi chơi
// đó trong dữ liệu gốc rồi đọc kết quả. UI không tự tính con số nào.
import { useMemo } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { deriveLedger, type GroupData, type IsoDate, type Session, type SessionResult } from '../../domain'

export interface SessionPreview {
  result: SessionResult
  /** Kho cầu ngay sau Buổi chơi này; `null` khi Chưa chốt cầu. */
  stockAfter: number | null
}

export function previewSession(data: GroupData, session: Session, today: IsoDate): SessionPreview {
  const sessions = [...data.sessions.filter((s) => s.id !== session.id), session]
  // Tính đến ngày muộn hơn giữa hôm nay và ngày Buổi chơi để Kho cầu có cả Buổi chơi này.
  const asOf = session.date > today ? session.date : today
  const ledger = deriveLedger({ ...data, sessions }, asOf)
  const entry = ledger.shuttleStock.history.find((e) => e.kind === 'session' && e.sessionId === session.id)
  return { result: ledger.sessions[session.id]!, stockAfter: entry ? entry.count : null }
}

/** `previewSession` cho Nhóm đang mở, tính lại khi Buổi chơi nháp hoặc dữ liệu đổi. */
export function useSessionPreview(session: Session): SessionPreview {
  const { data, today } = useCurrentGroup()
  return useMemo(() => previewSession(data, session, today), [data, session, today])
}
