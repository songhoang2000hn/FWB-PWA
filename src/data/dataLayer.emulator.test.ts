// Lớp dữ liệu trên Firebase emulator: ghi dữ liệu gốc qua lớp dữ liệu rồi đọc lại đúng kiểu domain.
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { GoogleAuthProvider, connectAuthEmulator, getAuth, signInWithCredential } from 'firebase/auth'
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { GroupAccount, GroupData, Invitation, Opening, Session } from '../domain'
import { createDataLayer, type DataLayer, type LoadedGroup } from './dataLayer'

const apps: FirebaseApp[] = []

/** Một người dùng đã đăng nhập Google (giả trên Auth emulator) với lớp dữ liệu riêng. */
async function signedInAs(sub: string): Promise<{ data: DataLayer; uid: string }> {
  const app = initializeApp({ apiKey: 'demo-api-key', projectId: 'demo-fwb' }, `${sub}-${Date.now()}`)
  apps.push(app)
  const auth = getAuth(app)
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })
  const db = getFirestore(app)
  connectFirestoreEmulator(db, '127.0.0.1', 8080)
  const { user } = await signInWithCredential(
    auth,
    GoogleAuthProvider.credential(JSON.stringify({ sub, email: `${sub}@example.com`, email_verified: true })),
  )
  return { data: createDataLayer(db, auth), uid: user.uid }
}

/** Chờ lần phát đầu tiên thoả `accept` của một Nhóm. */
function loadGroup(data: DataLayer, groupId: string, accept: (loaded: LoadedGroup) => boolean = () => true) {
  return new Promise<LoadedGroup>((resolve, reject) => {
    const stop = data.subscribeGroup(
      groupId,
      (loaded) => {
        if (!accept(loaded)) return
        stop()
        resolve(loaded)
      },
      reject,
    )
  })
}

const opening: Opening = { date: '2026-01-01', balance: 1_000_000, shuttleCount: 24, shuttleValue: 480_000 }
const byId = <T extends { id: string }>(records: T[]) => [...records].sort((a, b) => a.id.localeCompare(b.id))

afterAll(async () => {
  await Promise.all(apps.map((app) => deleteApp(app)))
})

describe('Lớp dữ liệu', () => {
  let thuQuy: DataLayer
  let thuQuyUid: string
  let groupId: string
  let ids: Record<string, string>
  let before: number
  let after: number

  beforeAll(async () => {
    ;({ data: thuQuy, uid: thuQuyUid } = await signedInAs('thu-quy'))
    before = Date.now()
    const group = thuQuy.createGroup({ name: 'Cầu lông tối thứ Ba', opening, myPlayerName: 'Hoàng' })
    groupId = group.id
    await group.committed

    const an = thuQuy.players.create(groupId, { name: 'An', note: 'Tay trái' })
    const binh = thuQuy.players.create(groupId, { name: 'Bình' })
    const membership = thuQuy.memberships.create(groupId, { playerId: an.id, startMonth: '2026-01', endMonth: null })
    const session = thuQuy.sessions.create(groupId, {
      date: '2026-01-06',
      playTime: { start: '07:00', end: '09:15' },
      courtFee: 300_000,
      shuttlesUsed: null,
      sharedCosts: [{ id: 'c1', description: 'Nước', amount: 20_000 }],
      participants: [
        { playerId: an.id, status: 'present', personalCosts: [], paid: false },
        { playerId: binh.id, status: 'absentCounted', personalCosts: [{ id: 'c2', description: 'Vợt', amount: 50_000 }], paid: true },
      ],
    })
    const purchase = thuQuy.shuttlePurchases.create(groupId, { date: '2026-01-05', tubes: 2, looseShuttles: 3, amount: 650_000 })
    const other = thuQuy.otherTransactions.create(groupId, { date: '2026-01-07', direction: 'income', description: 'Tài trợ', amount: 200_000 })
    const adjustment = thuQuy.adjustments.create(groupId, { date: '2026-01-31', amount: -5_000, note: 'Kiểm quỹ' })
    await Promise.all([an, binh, membership, session, purchase, other, adjustment].map((created) => created.committed))

    await thuQuy.setMonthlyFeeAmount(groupId, '2026-01', 150_000)
    await thuQuy.markMonthlyFeePaid(groupId, '2026-01', an.id, '2026-01-03')
    await thuQuy.markMonthlyFeePaid(groupId, '2026-01', binh.id, '2026-01-04')
    await thuQuy.unmarkMonthlyFeePaid(groupId, '2026-01', binh.id)
    await thuQuy.markMonthlyFeePaid(groupId, '2026-02', an.id, '2026-02-02')
    after = Date.now()

    const { data: loaded } = await loadGroup(thuQuy, groupId)
    ids = {
      // Người chơi của Thủ quỹ, tạo cùng batch với Nhóm.
      me: loaded.players.find((p) => p.accountId === thuQuyUid)!.id,
      an: an.id,
      binh: binh.id,
      membership: membership.id,
      session: session.id,
      purchase: purchase.id,
      other: other.id,
      adjustment: adjustment.id,
    }
  })

  it('ghi một bộ dữ liệu gốc rồi đọc lại đúng kiểu domain', async () => {
    const { group, data } = await loadGroup(thuQuy, groupId)
    const createdAt = expect.any(Number)

    expect(group).toEqual({ id: groupId, name: 'Cầu lông tối thứ Ba', ownerId: thuQuyUid, roles: {}, opening, createdAt })
    const expected: GroupData = {
      opening,
      players: byId([
        { id: ids.an, createdAt, name: 'An', note: 'Tay trái' },
        { id: ids.binh, createdAt, name: 'Bình' },
        { id: ids.me, createdAt, name: 'Hoàng', accountId: thuQuyUid },
      ]),
      memberships: [{ id: ids.membership, createdAt, playerId: ids.an, startMonth: '2026-01', endMonth: null }],
      monthlyFees: [
        { id: '2026-01', createdAt, month: '2026-01', amount: 150_000, paidOn: { [ids.an]: '2026-01-03' } },
        { id: '2026-02', createdAt, month: '2026-02', amount: null, paidOn: { [ids.an]: '2026-02-02' } },
      ],
      sessions: [
        {
          id: ids.session,
          createdAt,
          date: '2026-01-06',
          playTime: { start: '07:00', end: '09:15' },
          courtFee: 300_000,
          shuttlesUsed: null,
          sharedCosts: [{ id: 'c1', description: 'Nước', amount: 20_000 }],
          participants: [
            { playerId: ids.an, status: 'present', personalCosts: [], paid: false },
            { playerId: ids.binh, status: 'absentCounted', personalCosts: [{ id: 'c2', description: 'Vợt', amount: 50_000 }], paid: true },
          ],
        },
      ],
      shuttlePurchases: [{ id: ids.purchase, createdAt, date: '2026-01-05', tubes: 2, looseShuttles: 3, amount: 650_000 }],
      otherTransactions: [{ id: ids.other, createdAt, date: '2026-01-07', direction: 'income', description: 'Tài trợ', amount: 200_000 }],
      adjustments: [{ id: ids.adjustment, createdAt, date: '2026-01-31', amount: -5_000, note: 'Kiểm quỹ' }],
    }
    expect({ ...data, players: byId(data.players) }).toEqual(expected)

    const records = [group, ...data.players, ...data.memberships, ...data.monthlyFees, ...data.sessions,
      ...data.shuttlePurchases, ...data.otherTransactions, ...data.adjustments]
    for (const record of records) {
      expect(record.createdAt).toBeGreaterThanOrEqual(before)
      expect(record.createdAt).toBeLessThanOrEqual(after)
    }
  })

  it('sửa bản ghi không đổi createdAt; trường undefined bị xoá; xoá bản ghi thì biến mất', async () => {
    const { data: old } = await loadGroup(thuQuy, groupId)
    const oldAn = old.players.find((p) => p.id === ids.an)!
    const oldSession = old.sessions[0]

    // UI có thể truyền cả bản ghi cũ: id và createdAt trong đó bị bỏ qua.
    await thuQuy.players.update(groupId, ids.an, { ...oldAn, name: 'An Nguyễn', note: undefined })
    await thuQuy.sessions.update(groupId, ids.session, { shuttlesUsed: 10 })
    await thuQuy.adjustments.remove(groupId, ids.adjustment)
    await thuQuy.updateGroup(groupId, { name: 'Tối thứ Năm', opening: { ...opening, balance: 900_000 } })
    await thuQuy.setMonthlyFeeAmount(groupId, '2026-01', 160_000)

    const { group, data } = await loadGroup(thuQuy, groupId)
    expect(group.name).toBe('Tối thứ Năm')
    expect(data.opening.balance).toBe(900_000)
    expect(data.players.find((p) => p.id === ids.an)).toEqual({ id: ids.an, createdAt: oldAn.createdAt, name: 'An Nguyễn' })
    expect(data.sessions[0]).toEqual<Session>({ ...oldSession, shuttlesUsed: 10 })
    expect(data.adjustments).toEqual([])
    const fee = data.monthlyFees.find((f) => f.id === '2026-01')!
    expect(fee).toEqual({ ...old.monthlyFees.find((f) => f.id === '2026-01'), amount: 160_000 })
  })

  it('QR Quỹ: chưa có thì không có trường fundQr; lưu, đổi rồi xoá được', async () => {
    expect((await loadGroup(thuQuy, groupId)).group.fundQr).toBeUndefined()
    await thuQuy.updateGroup(groupId, { fundQr: '000201010211' })
    expect((await loadGroup(thuQuy, groupId)).group.fundQr).toBe('000201010211')
    // Sửa tên mà không nhắc tới QR Quỹ thì giữ nguyên QR.
    await thuQuy.updateGroup(groupId, { name: 'Tối thứ Năm' })
    expect((await loadGroup(thuQuy, groupId)).group.fundQr).toBe('000201010211')
    await thuQuy.updateGroup(groupId, { fundQr: null })
    expect((await loadGroup(thuQuy, groupId)).group.fundQr).toBeUndefined()
  })

  it('đặt Phí tháng về null thì bỏ mức riêng nhưng giữ người đã đóng', async () => {
    await thuQuy.setMonthlyFeeAmount(groupId, '2026-01', null)
    const { data } = await loadGroup(thuQuy, groupId)
    expect(data.monthlyFees.find((f) => f.id === '2026-01')).toMatchObject({ amount: null, paidOn: { [ids.an]: '2026-01-03' } })
  })

  it('Buổi chơi cũ chưa có Giờ chơi đọc ra là 18:30–20:30; chỉ ghi thật khi lưu lại', async () => {
    // Giả một Buổi chơi tạo trước khi có Giờ chơi: tài liệu không có trường `playTime`.
    const old = thuQuy.sessions.create(groupId, {
      date: '2026-01-13',
      playTime: undefined as never,
      courtFee: 300_000,
      shuttlesUsed: null,
      sharedCosts: [],
      participants: [],
    })
    await old.committed
    const read = (await loadGroup(thuQuy, groupId, ({ data }) => data.sessions.some((s) => s.id === old.id))).data
    expect(read.sessions.find((s) => s.id === old.id)?.playTime).toEqual({ start: '18:30', end: '20:30' })

    await thuQuy.sessions.update(groupId, old.id, { playTime: { start: '19:00', end: '21:00' } })
    const saved = (
      await loadGroup(thuQuy, groupId, ({ data }) => data.sessions.find((s) => s.id === old.id)?.playTime.start === '19:00')
    ).data
    expect(saved.sessions.find((s) => s.id === old.id)?.playTime).toEqual({ start: '19:00', end: '21:00' })
    await thuQuy.sessions.remove(groupId, old.id)
  })

  it('subscribeGroup phát lại khi có thay đổi', async () => {
    const seen: number[] = []
    const changed = loadGroup(thuQuy, groupId, ({ data }) => {
      seen.push(data.otherTransactions.length)
      return data.otherTransactions.length === 2
    })
    await new Promise((resolve) => setTimeout(resolve, 200))
    await thuQuy.otherTransactions.create(groupId, { date: '2026-01-08', direction: 'expense', description: 'Băng cán', amount: 30_000 }).committed
    await changed
    expect(seen[0]).toBe(1)
    expect(seen.at(-1)).toBe(2)
  })

  it('tạo Nhóm thì Danh bạ có sẵn Người chơi của Thủ quỹ: Liên kết với Tài khoản, là Khách', async () => {
    const { data } = await loadGroup(thuQuy, groupId)
    const mine = data.players.filter((p) => p.accountId === thuQuyUid)
    expect(mine.map((p) => p.name)).toEqual(['Hoàng'])
    expect(data.memberships.some((m) => m.playerId === mine[0]!.id)).toBe(false)
  })

  it('danh sách Nhóm chỉ gồm Nhóm của mình, sắp theo thời điểm tạo', async () => {
    const second = thuQuy.createGroup({ name: 'Cuối tuần', opening, fundQr: '000201010212', myPlayerName: 'Hoàng' })
    await second.committed
    const groups = await new Promise<{ id: string; fundQr?: string }[]>((resolve, reject) => {
      const stop = thuQuy.subscribeGroups(thuQuyUid, (list) => (stop(), resolve(list)), reject)
    })
    expect(groups.map((g) => g.id)).toEqual([groupId, second.id])
    // Tạo Nhóm kèm QR Quỹ: danh sách Nhóm đọc luôn QR, không phải đọc thêm (ADR 0009).
    expect(groups.map((g) => g.fundQr)).toEqual([undefined, '000201010212'])
  })

  it('Xoá Nhóm chỉ ghi deletedAt, dữ liệu giữ nguyên; danh sách Nhóm vẫn có Nhóm đã xoá; Khôi phục thì bỏ deletedAt', async () => {
    const listGroups = () =>
      new Promise<{ id: string; deletedAt?: number }[]>((resolve, reject) => {
        const stop = thuQuy.subscribeGroups(thuQuyUid, (list) => (stop(), resolve(list)), reject)
      })
    const old = await loadGroup(thuQuy, groupId)
    const start = Date.now()
    await thuQuy.deleteGroup(groupId)
    const deleted = await loadGroup(thuQuy, groupId, ({ group }) => group.deletedAt !== undefined)
    expect(deleted.group.deletedAt).toBeGreaterThanOrEqual(start - 1000)
    expect(deleted.data).toEqual(old.data)
    expect((await listGroups()).find((g) => g.id === groupId)?.deletedAt).toBe(deleted.group.deletedAt)

    await thuQuy.restoreGroup(groupId)
    const restored = await loadGroup(thuQuy, groupId, ({ group }) => group.deletedAt === undefined)
    expect(restored.group).toEqual(old.group)
    expect(restored.data).toEqual(old.data)
    expect((await listGroups()).find((g) => g.id === groupId)).not.toHaveProperty('deletedAt')
  })

  it('người dùng khác không xem được Nhóm: subscribeGroup báo lỗi, danh sách Nhóm trống', async () => {
    const { data: other, uid: otherUid } = await signedInAs('nguoi-khac')
    await expect(loadGroup(other, groupId)).rejects.toMatchObject({ code: 'permission-denied' })
    const groups = await new Promise<unknown[]>((resolve, reject) => {
      const stop = other.subscribeGroups(otherUid, (list) => (stop(), resolve(list)), reject)
    })
    expect(groups).toEqual([])
  })

  it('theo dõi người dùng hiện tại và đăng xuất', async () => {
    const users: (string | null)[] = []
    const stop = thuQuy.onUserChanged((user) => users.push(user?.email ?? null))
    await new Promise((resolve) => setTimeout(resolve, 100))
    await thuQuy.signOut()
    await new Promise((resolve) => setTimeout(resolve, 100))
    stop()
    expect(users).toEqual(['thu-quy@example.com', null])
  })
})

/** Chờ lần phát đầu tiên thoả `accept` của một hàm subscribe. */
function first<T>(subscribe: (onNext: (value: T) => void, onError: (error: Error) => void) => () => void, accept: (value: T) => boolean = () => true) {
  return new Promise<T>((resolve, reject) => {
    let stop: (() => void) | undefined
    let done = false
    stop = subscribe(
      (value) => {
        if (done || !accept(value)) return
        done = true
        setTimeout(() => stop?.())
        resolve(value)
      },
      reject,
    )
  })
}

describe('Lớp dữ liệu — Lời mời và Người xem', () => {
  it('mời Liên kết, đồng ý, Thủ quỹ thấy Người xem; Người xem tự Huỷ liên kết thì không mở được Nhóm nữa', async () => {
    const { data: chu, uid: chuUid } = await signedInAs('chu-moi')
    const { data: xem, uid: xemUid } = await signedInAs('nguoi-xem')
    const group = chu.createGroup({ name: 'Nhóm có Người xem', opening, myPlayerName: 'Tuấn' })
    await group.committed
    const binh = chu.players.create(group.id, { name: 'Bình' })
    await binh.committed

    const invited = chu.createInvitation({
      groupId: group.id,
      groupName: 'Nhóm có Người xem',
      inviterName: 'Tuấn',
      email: ' Nguoi-Xem@example.com ',
      kind: 'link',
      playerId: binh.id,
      playerName: 'Bình',
    })
    await invited.committed
    const pending = await first<Invitation[]>((next, fail) => chu.subscribeGroupInvitations(group.id, chuUid, next, fail), (l) => l.length === 1)
    expect(pending[0]).toMatchObject({ email: 'nguoi-xem@example.com', kind: 'link', playerId: binh.id, status: 'pending' })

    const mine = await first<Invitation[]>((next, fail) => xem.subscribeMyInvitations('nguoi-xem@example.com', next, fail), (l) => l.length === 1)
    await xem.acceptInvitation(mine[0]!)

    const viewerGroups = await first<{ id: string; roles: Record<string, string> }[]>((next, fail) =>
      xem.subscribeGroups(xemUid, (groups) => next(groups), fail),
    )
    expect(viewerGroups.map((g) => g.id)).toEqual([group.id])
    expect(viewerGroups[0]!.roles).toEqual({ [xemUid]: 'viewer' })
    const loaded = await loadGroup(xem, group.id)
    expect(loaded.data.players.find((p) => p.id === binh.id)?.accountId).toBe(xemUid)

    const accounts = await first<GroupAccount[]>((next, fail) => chu.subscribeGroupAccounts(group.id, next, fail), (l) => l.length === 1)
    expect(accounts[0]).toMatchObject({ uid: xemUid, email: 'nguoi-xem@example.com', playerId: binh.id, invitationId: invited.id })
    expect(await first<Invitation[]>((next, fail) => xem.subscribeMyInvitations('nguoi-xem@example.com', next, fail))).toEqual([])

    await xem.unlinkAccount(group.id, xemUid)
    // Máy mới (bộ nhớ đệm trống) để chắc chắn là server từ chối.
    await expect(loadGroup((await signedInAs('nguoi-xem')).data, group.id)).rejects.toMatchObject({ code: 'permission-denied' })
    const after = await loadGroup(chu, group.id, ({ data }) => data.players.every((p) => p.id !== binh.id || p.accountId === undefined))
    expect(after.group.roles).toEqual({})
    expect(await first<GroupAccount[]>((next, fail) => chu.subscribeGroupAccounts(group.id, next, fail), (l) => l.length === 0)).toEqual([])
  })

  it('mời vào Nhóm: đồng ý thì có Người chơi mới mang Liên kết; Thủ quỹ Huỷ liên kết được; từ chối thì Lời mời biến mất', async () => {
    const { data: chu } = await signedInAs('chu-moi-2')
    const { data: moi, uid: moiUid } = await signedInAs('nguoi-moi')
    const group = chu.createGroup({ name: 'Nhóm thứ Bảy', opening, myPlayerName: 'Lan' })
    await group.committed
    const join = chu.createInvitation({
      groupId: group.id,
      groupName: 'Nhóm thứ Bảy',
      inviterName: 'Lan',
      email: 'nguoi-moi@example.com',
      kind: 'join',
      playerNames: ['Lan'],
    })
    await join.committed
    const [invitation] = await first<Invitation[]>((next, fail) => moi.subscribeMyInvitations('nguoi-moi@example.com', next, fail), (l) => l.length === 1)
    expect(invitation!.playerNames).toEqual(['Lan'])
    await moi.acceptInvitation(invitation!, { name: 'Phong', note: 'tay trái' })
    const loaded = await loadGroup(moi, group.id)
    expect(loaded.data.players.filter((p) => p.accountId === moiUid).map((p) => [p.name, p.note])).toEqual([['Phong', 'tay trái']])

    await chu.unlinkAccount(group.id, moiUid)
    await expect(loadGroup((await signedInAs('nguoi-moi')).data, group.id)).rejects.toMatchObject({ code: 'permission-denied' })

    const again = chu.createInvitation({ groupId: group.id, groupName: 'Nhóm thứ Bảy', inviterName: 'Lan', email: 'nguoi-moi@example.com', kind: 'join' })
    await again.committed
    await first<Invitation[]>((next, fail) => moi.subscribeMyInvitations('nguoi-moi@example.com', next, fail), (l) => l.length === 1)
    await moi.declineInvitation(again.id)
    expect(await first<Invitation[]>((next, fail) => moi.subscribeMyInvitations('nguoi-moi@example.com', next, fail))).toEqual([])
  })
})

describe('Lớp dữ liệu — Thông báo', () => {
  it('người mời thấy Lời mời đã trả lời (đồng ý, từ chối), mới nhất trước; không thấy Lời mời đã huỷ', async () => {
    const { data: chu, uid: chuUid } = await signedInAs('chu-thong-bao')
    const { data: moi } = await signedInAs('nguoi-nhan-tb')
    const group = chu.createGroup({ name: 'Nhóm Thông báo', opening, myPlayerName: 'Tuấn' })
    await group.committed
    const invite = (kind: 'join') => chu.createInvitation({ groupId: group.id, groupName: 'Nhóm Thông báo', inviterName: 'Tuấn', email: 'nguoi-nhan-tb@example.com', kind })
    const cancelled = invite('join')
    await cancelled.committed
    await chu.cancelInvitation(cancelled.id)
    const declined = invite('join')
    await declined.committed
    await moi.declineInvitation(declined.id)
    const accepted = invite('join')
    await accepted.committed
    const [pending] = await first<Invitation[]>((next, fail) => moi.subscribeMyInvitations('nguoi-nhan-tb@example.com', next, fail), (l) => l.length === 1)
    await moi.acceptInvitation(pending!, { name: 'Phong' })

    const answered = await first<Invitation[]>((next, fail) => chu.subscribeAnsweredInvitations(chuUid, next, fail), (l) => l.length === 2)
    expect(answered.map((i) => [i.id, i.status])).toEqual([
      [accepted.id, 'accepted'],
      [declined.id, 'declined'],
    ])
    expect(answered[0]!.responderName).toBe('Phong')
  })

  it('mốc đọc Thông báo: chưa có là null, ghi rồi đọc lại đúng', async () => {
    const { data, uid } = await signedInAs('doc-thong-bao')
    expect(await first<number | null>((next, fail) => data.subscribeNotificationsReadAt(uid, next, fail))).toBeNull()
    await data.markNotificationsRead(uid, Date.UTC(2026, 11, 12, 8, 0))
    expect(await first<number | null>((next, fail) => data.subscribeNotificationsReadAt(uid, next, fail), (v) => v !== null)).toBe(Date.UTC(2026, 11, 12, 8, 0))
  })
})
