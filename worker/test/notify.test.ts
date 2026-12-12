import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../src/env'
import { resetTokenCache } from '../src/googleAuth'
import { resetKeyCache } from '../src/idToken'
import worker from '../src/index'
import { planPush } from '../src/notify'
import { FakeGoogle, PROJECT, foreignToken } from './fakeGoogle'

const APP = 'https://fwb-console.web.app'
let google: FakeGoogle
let env: Env

const T = Date.UTC(2026, 11, 10)

/** Lời mời Liên kết đang chờ huy@gmail.com, do "chu" (Tuấn) gửi. */
function seed() {
  google.set('invitations/moi', {
    groupId: 'g',
    groupName: 'FWB tối thứ Ba',
    inviterId: 'chu',
    inviterName: 'Tuấn',
    email: 'huy@gmail.com',
    kind: 'link',
    playerId: 'p-huy',
    playerName: 'Huy A7',
    status: 'pending',
    createdAt: T,
  })
  google.set('users/huy', { email: 'huy@gmail.com', notificationsReadAt: T - 1000 })
  google.set('users/huy/devices/tok:huy-1', { userAgent: 'Android' })
  google.set('users/huy/devices/tok:huy-2', { userAgent: 'iPhone' })
  google.set('users/chu', { email: 'chu@gmail.com' })
  google.set('users/chu/devices/tok:chu', { userAgent: 'Mac' })
}

async function call(uid: string | null, body: unknown = { invitationId: 'moi' }, headers: Record<string, string> = {}) {
  const auth: Record<string, string> = uid === null ? {} : { authorization: `Bearer ${await google.idToken(uid)}` }
  const response = await worker.fetch(
    new Request('https://fwb-push.example.workers.dev/notify', {
      method: 'POST',
      headers: { origin: APP, 'content-type': 'application/json', ...auth, ...headers },
      body: JSON.stringify(body),
    }),
    env,
  )
  return { status: response.status, body: (await response.json()) as Record<string, unknown>, headers: response.headers }
}

/** Người trả lời Lời mời (như app ghi khi đồng ý, từ chối, tự Huỷ liên kết). */
function answer(status: string, responderId = 'huy', responderName = 'Huy A7') {
  const doc = google.docs.get('invitations/moi')!
  google.set('invitations/moi', { ...doc.fields, status, responderId, responderName, respondedAt: T + 60_000 })
}

beforeEach(async () => {
  resetKeyCache()
  resetTokenCache()
  google = await FakeGoogle.create()
  env = { FIREBASE_PROJECT_ID: PROJECT, APP_ORIGIN: `${APP}, https://fwb-console.firebaseapp.com`, SERVICE_ACCOUNT_JSON: google.serviceAccountJson }
  seed()
})
afterEach(() => vi.unstubAllGlobals())

describe('chọn người nhận', () => {
  const invitation = { inviterId: 'chu', responderId: 'huy' }

  it('Lời mời đang chờ: chỉ người mời gọi được, gửi cho người được mời', () => {
    expect(planPush({ ...invitation, status: 'pending', responderId: undefined }, 'chu')).toEqual({ action: 'send', kind: 'invited', to: 'invitee' })
    expect(planPush({ ...invitation, status: 'pending', responderId: undefined }, 'huy').action).toBe('forbidden')
  })

  it('đồng ý, từ chối, tự Huỷ liên kết: chỉ người trả lời gọi được, gửi cho người mời', () => {
    for (const status of ['accepted', 'declined', 'unlinked'] as const) {
      expect(planPush({ ...invitation, status }, 'huy')).toEqual({ action: 'send', kind: status, to: 'inviter' })
      expect(planPush({ ...invitation, status }, 'chu').action).toBe('forbidden')
      expect(planPush({ ...invitation, status }, 'khac').action).toBe('forbidden')
    }
    // Từ chối từ bản app cũ (chưa ghi responderId): không ai gửi được.
    expect(planPush({ inviterId: 'chu', status: 'declined' }, 'huy').action).toBe('forbidden')
  })

  it('huỷ Lời mời, Thủ quỹ Huỷ liên kết: không gửi', () => {
    for (const status of ['cancelled', 'removed'] as const) {
      expect(planPush({ ...invitation, status }, 'chu').action).toBe('skip')
      expect(planPush({ ...invitation, status }, 'khac').action).toBe('forbidden')
    }
  })
})

describe('POST /notify', () => {
  it('Lời mời mới: gửi tới mọi thiết bị của người được mời, câu chữ như trang Thông báo, badge là số chưa đọc', async () => {
    const result = await call('chu')
    expect(result).toMatchObject({ status: 200, body: { sent: 2, removed: 0 } })
    expect(result.headers.get('access-control-allow-origin')).toBe(APP)
    expect(google.sent.map((push) => push.token)).toEqual(['tok:huy-1', 'tok:huy-2'])
    expect(google.sent[0].data).toEqual({
      title: 'FWB tối thứ Ba',
      body: 'Tuấn đã mời bạn Liên kết với Người chơi Huy A7',
      url: '/notifications',
      badge: '1',
      tag: 'moi-pending',
    })
    expect(google.field('invitations/moi', 'pushedStatus')).toBe('pending')
  })

  it('badge tính cả Lời mời khác đang chờ và Thông báo của Lời mời mình gửi, theo mốc đã đọc', async () => {
    google.set('invitations/khac', { inviterId: 'lan', inviterName: 'Lan', email: 'huy@gmail.com', kind: 'join', status: 'pending', createdAt: T - 500 })
    google.set('invitations/da-doc', { inviterId: 'lan', inviterName: 'Lan', email: 'huy@gmail.com', kind: 'join', status: 'pending', createdAt: T - 9000 })
    google.set('invitations/huy-gui', { inviterId: 'huy', email: 'x@gmail.com', kind: 'join', status: 'declined', createdAt: T - 9000, respondedAt: T })
    google.set('invitations/huy-cho', { inviterId: 'huy', email: 'y@gmail.com', kind: 'join', status: 'pending', createdAt: T })
    await call('chu')
    // moi, khac, huy-gui mới hơn mốc đọc; da-doc cũ hơn; huy-cho đang chờ người khác (không phải Thông báo của huy).
    expect(google.sent[0].data.badge).toBe('3')
  })

  it('gọi lại với cùng trạng thái thì không gửi trùng', async () => {
    await call('chu')
    const again = await call('chu')
    expect(again).toMatchObject({ status: 200, body: { sent: 0, skipped: 'duplicate' } })
    expect(google.sent).toHaveLength(2)
  })

  it('đồng ý: người trả lời gọi, gửi cho người mời; trạng thái mới thì gửi tiếp', async () => {
    await call('chu')
    answer('accepted')
    const result = await call('huy')
    expect(result).toMatchObject({ status: 200, body: { sent: 1 } })
    expect(google.sent.at(-1)).toEqual({
      token: 'tok:chu',
      data: { title: 'FWB tối thứ Ba', body: 'Huy A7 đã đồng ý Liên kết với Người chơi Huy A7', url: '/notifications', badge: '1', tag: 'moi-accepted' },
    })
    expect(google.field('invitations/moi', 'pushedStatus')).toBe('accepted')
  })

  it('từ chối và tự Huỷ liên kết dùng đúng câu chữ', async () => {
    answer('declined', 'huy', '')
    await call('huy')
    expect(google.sent.at(-1)?.data.body).toBe('Huy A7 đã từ chối Liên kết với Người chơi Huy A7')
    answer('unlinked')
    await call('huy')
    expect(google.sent.at(-1)?.data.body).toBe('Huy A7 đã thôi vào Nhóm (Huỷ liên kết)')
  })

  it('người gọi sai vai: 403, không gửi, không ghi pushedStatus', async () => {
    expect((await call('huy')).status).toBe(403)
    answer('accepted')
    expect((await call('chu')).status).toBe(403)
    expect((await call('khac')).status).toBe(403)
    expect(google.sent).toEqual([])
    expect(google.field('invitations/moi', 'pushedStatus')).toBeUndefined()
  })

  it('Lời mời đã huỷ hay Thủ quỹ Huỷ liên kết: không gửi', async () => {
    answer('cancelled', 'chu')
    expect(await call('chu')).toMatchObject({ status: 200, body: { sent: 0, skipped: 'status' } })
    expect(google.sent).toEqual([])
  })

  it('token FCM hết hạn (UNREGISTERED, 404) thì xoá thiết bị', async () => {
    google.unregistered.add('tok:huy-2')
    expect(await call('chu')).toMatchObject({ status: 200, body: { sent: 1, removed: 1 } })
    expect(google.docs.has('users/huy/devices/tok:huy-1')).toBe(true)
    expect(google.docs.has('users/huy/devices/tok:huy-2')).toBe(false)
  })

  it('mọi thiết bị lỗi tạm thời: 502 và trả lại pushedStatus để app gọi lại', async () => {
    google.failing.add('tok:huy-1')
    google.failing.add('tok:huy-2')
    expect((await call('chu')).status).toBe(502)
    expect(google.field('invitations/moi', 'pushedStatus')).toBeUndefined()
    google.failing.clear()
    expect(await call('chu')).toMatchObject({ status: 200, body: { sent: 2 } })
  })

  it('người nhận chưa có Tài khoản hoặc chưa bật thông báo: không gửi, vẫn ghi đã xử lý', async () => {
    google.docs.delete('users/huy')
    expect(await call('chu')).toMatchObject({ status: 200, body: { sent: 0 } })
    expect(google.field('invitations/moi', 'pushedStatus')).toBe('pending')
  })

  it('ID token giả, ký bằng khoá khác hoặc thiếu: 401', async () => {
    expect((await call(null, undefined, { authorization: 'Bearer gia' })).status).toBe(401)
    expect((await call(null, undefined, { authorization: `Bearer ${await foreignToken('chu')}` })).status).toBe(401)
    expect((await call(null)).status).toBe(401)
    expect(google.sent).toEqual([])
  })

  it('Lời mời không có: 404; body sai: 400', async () => {
    expect((await call('chu', { invitationId: 'khong-co' })).status).toBe(404)
    expect((await call('chu', { invitationId: '../users/chu' })).status).toBe(400)
    expect((await call('chu', {})).status).toBe(400)
  })
})

describe('CORS', () => {
  it('preflight từ origin của app: cho phép POST với Authorization', async () => {
    const response = await worker.fetch(new Request('https://w/notify', { method: 'OPTIONS', headers: { origin: 'https://fwb-console.firebaseapp.com' } }), env)
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe('https://fwb-console.firebaseapp.com')
    expect(response.headers.get('access-control-allow-headers')).toContain('authorization')
  })

  it('origin lạ: 403, không có header CORS', async () => {
    const result = await call('chu', undefined, { origin: 'https://evil.example' })
    expect(result.status).toBe(403)
    expect(result.headers.get('access-control-allow-origin')).toBeNull()
    expect(google.sent).toEqual([])
  })
})
