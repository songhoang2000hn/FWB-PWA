// Ghi Buổi chơi của Nhóm đang mở. Không chờ server (có thể đang offline): thay đổi hiện ngay từ bộ
// nhớ đệm, chỉ báo lỗi khi server từ chối.
import { useMemo } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { dataLayer, type RecordInput } from '../../data'
import type { Participant, Session } from '../../domain'
import { useToast } from '../../ui'

export type SessionInput = RecordInput<Session>

export interface SessionWrites {
  /** Tạo Buổi chơi; trả về `id` ngay (kể cả khi offline). */
  createSession(input: SessionInput): string
  /** Ghi đè mọi thông tin của Buổi chơi (form sửa). */
  updateSession(sessionId: string, input: SessionInput): void
  /** Chốt cầu: ghi số quả cầu đã dùng. */
  settleSession(sessionId: string, shuttlesUsed: number): void
  /** Ghi lại danh sách Người tham gia (đánh dấu đã trả / đã hoàn lại Chi phí riêng). */
  updateParticipants(sessionId: string, participants: Participant[]): void
  removeSession(sessionId: string): void
}

/** Các thao tác ghi Buổi chơi của Nhóm đang mở (dùng trong khung Nhóm). */
export function useSessionWrites(): SessionWrites {
  const { group } = useCurrentGroup()
  const toast = useToast()
  const groupId = group.id

  return useMemo(() => {
    const failed = () => toast('Không lưu được Buổi chơi lên máy chủ.')
    return {
      createSession(input) {
        const { id, committed } = dataLayer.sessions.create(groupId, input)
        committed.catch(failed)
        return id
      },
      updateSession(sessionId, input) {
        dataLayer.sessions.update(groupId, sessionId, input).catch(failed)
      },
      settleSession(sessionId, shuttlesUsed) {
        dataLayer.sessions.update(groupId, sessionId, { shuttlesUsed }).catch(failed)
      },
      updateParticipants(sessionId, participants) {
        dataLayer.sessions.update(groupId, sessionId, { participants }).catch(failed)
      },
      removeSession(sessionId) {
        dataLayer.sessions.remove(groupId, sessionId).catch(() => toast('Không xoá được Buổi chơi trên máy chủ.'))
      },
    } satisfies SessionWrites
  }, [groupId, toast])
}
