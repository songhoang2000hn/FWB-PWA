// Hàng đợi gọi Worker sau mỗi lần ghi Lời mời (tạo, đồng ý, từ chối, tự Huỷ liên kết). Lỗi mạng hay Worker tạm lỗi
// thì giữ trong localStorage và gửi lại khi có mạng (`online`) hoặc lần mở app sau; push đến muộn là chấp nhận được.
// Chỉ gọi Worker khi bản ghi đã lên server (`ready`): Worker đọc trạng thái Lời mời trên server để kiểm người gọi,
// gọi sớm quá thì bị từ chối nhầm.

/** Một lần gọi Worker đang chờ. */
export interface PendingNotify {
  uid: string
  invitationId: string
  /** Lúc xếp vào hàng (mili giây). */
  at: number
  /** Server đã nhận bản ghi, gọi Worker được. */
  ready: boolean
}

/** Giữ tối đa 3 ngày; quá thì bỏ (Thông báo trong app vẫn có). */
export const MAX_AGE = 3 * 24 * 3600_000

/**
 * Kết quả gọi Worker có nên thử lại không. Thành công, request sai (400) và sai vai (403) thì thôi. Còn lại (lỗi
 * mạng, 401, 404 khi Lời mời chưa lên server, 409, 429, 5xx) thì thử lại sau.
 */
export function shouldRetry(status: number | 'network'): boolean {
  if (status === 'network') return true
  return !((status >= 200 && status < 300) || status === 400 || status === 403)
}

export interface QueueDeps {
  read(): string | null
  write(value: string): void
  /** Gọi Worker cho một Lời mời; trả mã HTTP, hoặc `'network'` khi không gọi được. */
  send(invitationId: string): Promise<number | 'network'>
  now(): number
}

export interface NotifyQueue {
  /** Xếp vào hàng một lần gọi Worker cho Lời mời `invitationId` do Tài khoản `uid` ghi (server chưa nhận). */
  enqueue(uid: string, invitationId: string): void
  /** Server đã nhận bản ghi của Lời mời `invitationId` (không truyền thì mọi Lời mời của `uid`). */
  markReady(uid: string, invitationId?: string): void
  /** Bỏ lần gọi cho Lời mời `invitationId` (bản ghi không lên được server). */
  remove(uid: string, invitationId: string): void
  /** Gửi các lần gọi đã sẵn sàng của Tài khoản `uid` (chỉ một lượt chạy cùng lúc). */
  flush(uid: string): Promise<void>
  pending(): PendingNotify[]
}

export function createNotifyQueue(deps: QueueDeps): NotifyQueue {
  let running: Promise<void> | null = null

  function load(): PendingNotify[] {
    try {
      const parsed: unknown = JSON.parse(deps.read() ?? '[]')
      if (!Array.isArray(parsed)) return []
      const fresh = deps.now() - MAX_AGE
      return parsed.filter(
        (item): item is PendingNotify =>
          typeof item?.uid === 'string' &&
          typeof item?.invitationId === 'string' &&
          typeof item?.at === 'number' &&
          typeof item?.ready === 'boolean' &&
          item.at > fresh,
      )
    } catch {
      return []
    }
  }

  function save(items: PendingNotify[]) {
    deps.write(JSON.stringify(items))
  }

  async function run(uid: string) {
    for (const item of load().filter((entry) => entry.uid === uid && entry.ready)) {
      let status: number | 'network'
      try {
        status = await deps.send(item.invitationId)
      } catch {
        status = 'network'
      }
      if (shouldRetry(status)) continue
      save(load().filter((entry) => !(entry.uid === item.uid && entry.invitationId === item.invitationId && entry.at <= item.at)))
    }
  }

  return {
    enqueue(uid, invitationId) {
      const items = load().filter((entry) => !(entry.uid === uid && entry.invitationId === invitationId))
      save([...items, { uid, invitationId, at: deps.now(), ready: false }])
    },
    markReady(uid, invitationId) {
      save(load().map((entry) => (entry.uid === uid && (invitationId === undefined || entry.invitationId === invitationId) ? { ...entry, ready: true } : entry)))
    },
    remove(uid, invitationId) {
      save(load().filter((entry) => !(entry.uid === uid && entry.invitationId === invitationId)))
    },
    flush(uid) {
      // Lượt đang chạy xong thì chạy thêm một lượt, để lần ghi vừa xếp hàng không phải chờ tới lần mở app sau.
      const next: Promise<void> = (running ?? Promise.resolve()).then(() => run(uid)).catch(() => {})
      running = next
      void next.then(() => {
        if (running === next) running = null
      })
      return next
    },
    pending: load,
  }
}
