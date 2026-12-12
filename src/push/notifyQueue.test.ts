import { describe, expect, it } from 'vitest'
import { MAX_AGE, createNotifyQueue, shouldRetry, type NotifyQueue, type QueueDeps } from './notifyQueue'

/** Xếp hàng và đánh dấu server đã nhận. */
function add(queue: NotifyQueue, uid: string, invitationId: string) {
  queue.enqueue(uid, invitationId)
  queue.markReady(uid, invitationId)
}

function setup(results: Record<string, (number | 'network')[]> = {}) {
  let stored: string | null = null
  let now = 1_000_000
  const calls: string[] = []
  const deps: QueueDeps = {
    read: () => stored,
    write: (value) => {
      stored = value
    },
    async send(invitationId) {
      calls.push(invitationId)
      return results[invitationId]?.shift() ?? 200
    },
    now: () => now,
  }
  return { queue: createNotifyQueue(deps), calls, advance: (ms: number) => (now += ms), setStored: (value: string) => (stored = value) }
}

describe('hàng đợi gọi Worker', () => {
  it('gọi xong thì bỏ khỏi hàng', async () => {
    const { queue, calls } = setup()
    add(queue, 'chu', 'a')
    await queue.flush('chu')
    expect(calls).toEqual(['a'])
    expect(queue.pending()).toEqual([])
  })

  it('lỗi mạng, 5xx, 404 (Lời mời chưa lên server) thì giữ lại và gửi lại lần sau', async () => {
    const { queue, calls } = setup({ a: ['network', 200], b: [503, 200], c: [404, 200] })
    for (const id of ['a', 'b', 'c']) add(queue, 'chu', id)
    await queue.flush('chu')
    expect(queue.pending().map((item) => item.invitationId)).toEqual(['a', 'b', 'c'])
    await queue.flush('chu')
    expect(queue.pending()).toEqual([])
    expect(calls).toEqual(['a', 'b', 'c', 'a', 'b', 'c'])
  })

  it('sai vai (403) hay request sai (400) thì bỏ, không thử lại', () => {
    expect(shouldRetry(403)).toBe(false)
    expect(shouldRetry(400)).toBe(false)
    expect(shouldRetry(200)).toBe(false)
    expect(shouldRetry(401)).toBe(true)
    expect(shouldRetry(409)).toBe(true)
  })

  it('chỉ gửi các lần gọi của Tài khoản đang đăng nhập', async () => {
    const { queue, calls } = setup()
    add(queue, 'chu', 'a')
    add(queue, 'khac', 'b')
    await queue.flush('chu')
    expect(calls).toEqual(['a'])
    expect(queue.pending().map((item) => item.uid)).toEqual(['khac'])
  })

  it('xếp hàng lại cùng Lời mời thì chỉ giữ một', () => {
    const { queue } = setup()
    add(queue, 'chu', 'a')
    add(queue, 'chu', 'a')
    expect(queue.pending()).toHaveLength(1)
  })

  it('bỏ được một lần gọi (bản ghi không lên được server)', () => {
    const { queue } = setup()
    add(queue, 'chu', 'a')
    add(queue, 'chu', 'b')
    queue.remove('chu', 'a')
    expect(queue.pending().map((item) => item.invitationId)).toEqual(['b'])
  })

  it('quá 3 ngày thì bỏ', async () => {
    const { queue, calls, advance } = setup({ a: ['network'] })
    add(queue, 'chu', 'a')
    await queue.flush('chu')
    advance(MAX_AGE + 1)
    expect(queue.pending()).toEqual([])
    await queue.flush('chu')
    expect(calls).toEqual(['a'])
  })

  it('dữ liệu hỏng trong localStorage thì coi như hàng trống', () => {
    const { queue, setStored } = setup()
    setStored('{hỏng')
    expect(queue.pending()).toEqual([])
    setStored('[{"uid":1},{"uid":"chu","invitationId":"a","at":1}]')
    expect(queue.pending()).toEqual([])
  })

  it('chỉ gọi Worker khi server đã nhận bản ghi; mở app lại thì đánh dấu mọi bản ghi đã lên', async () => {
    const { queue, calls } = setup()
    queue.enqueue('chu', 'a')
    queue.enqueue('chu', 'b')
    queue.markReady('chu', 'a')
    await queue.flush('chu')
    expect(calls).toEqual(['a'])
    queue.markReady('chu')
    await queue.flush('chu')
    expect(calls).toEqual(['a', 'b'])
  })

  it('hai lượt gửi cùng lúc chạy lần lượt, không gọi trùng', async () => {
    const { queue, calls } = setup()
    add(queue, 'chu', 'a')
    await Promise.all([queue.flush('chu'), queue.flush('chu')])
    expect(calls).toEqual(['a'])
  })
})
