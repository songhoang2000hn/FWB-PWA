import { describe, expect, it } from 'vitest'
import { deriveNotifications, isUnread, nextReadAt, notificationText, unreadCount, type Invitation } from './index'

function invitation(patch: Partial<Invitation>): Invitation {
  return {
    id: 'i',
    groupId: 'g',
    groupName: 'FWB',
    inviterId: 'chu',
    inviterName: 'Tuấn',
    email: 'huy@gmail.com',
    kind: 'link',
    playerId: 'p-huy',
    playerName: 'Huy A7',
    status: 'pending',
    createdAt: 100,
    ...patch,
  }
}

const texts = (list: ReturnType<typeof deriveNotifications>) => list.map(notificationText)

describe('Thông báo suy ra từ Lời mời', () => {
  it('Lời mời đang chờ gửi tới mình: câu mời, in đậm tên Người chơi khi là Lời mời Liên kết', () => {
    const list = deriveNotifications(
      [invitation({ id: 'a', createdAt: 200 }), invitation({ id: 'b', kind: 'join', inviterName: 'Lan', playerId: undefined, playerName: undefined })],
      [],
    )
    expect(texts(list)).toEqual(['Tuấn đã mời bạn Liên kết với Người chơi Huy A7', 'Lan đã mời bạn vào Nhóm'])
    expect(list[0]).toMatchObject({ kind: 'invited', at: 200, parts: ['Tuấn đã mời bạn Liên kết với Người chơi ', { strong: 'Huy A7' }] })
  })

  it('Lời mời gửi tới mình đã trả lời thì không còn trong danh sách', () => {
    const received = ['accepted', 'declined', 'cancelled', 'unlinked', 'removed'].map((status) =>
      invitation({ id: status, status: status as Invitation['status'] }),
    )
    expect(deriveNotifications(received, [])).toEqual([])
  })

  it('Lời mời mình gửi: đồng ý, từ chối, Huỷ liên kết; tên là tên Người chơi, Lời mời vào Nhóm bị từ chối thì dùng email', () => {
    const sent = [
      invitation({ id: 'link-ok', status: 'accepted', respondedAt: 600, responderName: 'Huy A7' }),
      invitation({ id: 'join-ok', kind: 'join', playerId: undefined, playerName: undefined, status: 'accepted', respondedAt: 500, responderName: 'Phong' }),
      invitation({ id: 'join-no', kind: 'join', email: 'nghia.a7@gmail.com', playerId: undefined, playerName: undefined, status: 'declined', respondedAt: 400 }),
      invitation({ id: 'link-no', playerName: 'Minh', status: 'declined', respondedAt: 300 }),
      invitation({ id: 'unlinked', playerName: 'Lập A7', status: 'unlinked', respondedAt: 200, responderName: 'Lập A7' }),
    ]
    const list = deriveNotifications([], sent)
    expect(texts(list)).toEqual([
      'Huy A7 đã đồng ý Liên kết với Người chơi Huy A7',
      'Phong đã đồng ý vào Nhóm và tự thêm mình vào Danh bạ',
      'nghia.a7@gmail.com đã từ chối Lời mời vào Nhóm',
      'Minh đã từ chối Liên kết với Người chơi Minh',
      'Lập A7 đã thôi vào Nhóm (Huỷ liên kết)',
    ])
    expect(list.map((n) => n.kind)).toEqual(['accepted', 'accepted', 'declined', 'declined', 'unlinked'])
    expect(list.map((n) => n.at)).toEqual([600, 500, 400, 300, 200])
  })

  it('bỏ Lời mời mình gửi đang chờ, đã huỷ (cancelled) và đã Huỷ liên kết Người xem (removed)', () => {
    const sent = ['pending', 'cancelled', 'removed'].map((status) => invitation({ id: status, status: status as Invitation['status'], respondedAt: 300 }))
    expect(deriveNotifications([], sent)).toEqual([])
  })

  it('gộp hai nguồn, mới nhất trước', () => {
    const list = deriveNotifications(
      [invitation({ id: 'moi', createdAt: 250 })],
      [invitation({ id: 'cu', status: 'accepted', respondedAt: 100 }), invitation({ id: 'moi-nhat', status: 'declined', respondedAt: 300 })],
    )
    expect(list.map((n) => n.id)).toEqual(['moi-nhat', 'moi', 'cu'])
  })
})

describe('Thông báo chưa đọc', () => {
  const list = [{ at: 100 }, { at: 200 }, { at: 300 }]

  it('mới hơn mốc đọc cuối là chưa đọc', () => {
    expect(unreadCount(list, 150)).toBe(2)
    expect(unreadCount(list, 300)).toBe(0)
    expect(isUnread({ at: 200 }, 200)).toBe(false)
    expect(isUnread({ at: 201 }, 200)).toBe(true)
  })

  it('chưa có mốc đọc thì mọi Thông báo đều chưa đọc', () => {
    expect(unreadCount(list, null)).toBe(3)
    expect(unreadCount([], null)).toBe(0)
  })

  it('mốc đọc mới là bây giờ, hoặc Thông báo mới nhất nếu muộn hơn', () => {
    expect(nextReadAt(list, 1000)).toBe(1000)
    expect(nextReadAt(list, 250)).toBe(300)
    expect(nextReadAt([], 250)).toBe(250)
  })
})
