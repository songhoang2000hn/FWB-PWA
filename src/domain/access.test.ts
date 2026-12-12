import { describe, expect, it } from 'vitest'
import { accountGroups, canWrite, groupRole, inviteProblem, isEmail, normalizeEmail, pendingInvitationOf, type GroupAccount, type Invitation } from './index'
import type { Player } from './types'

const players: Player[] = [
  { id: 'p-chu', name: 'Tuấn', accountId: 'chu', createdAt: 1 },
  { id: 'p-huy', name: 'Huy', accountId: 'huy', createdAt: 2 },
  { id: 'p-lap', name: 'Lập', createdAt: 3 },
  { id: 'p-nghia', name: 'Nghĩa', createdAt: 4 },
]
const accounts: GroupAccount[] = [{ uid: 'huy', email: 'huy@gmail.com', playerId: 'p-huy', invitationId: 'i0', joinedAt: 1 }]

function invitation(patch: Partial<Invitation>): Invitation {
  return {
    id: 'i',
    groupId: 'g',
    groupName: 'FWB',
    inviterId: 'chu',
    inviterName: 'Tuấn',
    email: 'lap@gmail.com',
    kind: 'link',
    playerId: 'p-lap',
    playerName: 'Lập',
    status: 'pending',
    createdAt: 1,
    ...patch,
  }
}

const base = { ownerEmail: 'Tuan@Gmail.com', ownerId: 'chu', players, accounts, invitations: [] as Invitation[] }

describe('Vai trò trong Nhóm', () => {
  it('chủ Nhóm là Thủ quỹ, roles[uid] = viewer là Người xem, còn lại không vào được', () => {
    const group = { ownerId: 'chu', roles: { huy: 'viewer' } }
    expect(groupRole(group, 'chu')).toBe('treasurer')
    expect(groupRole(group, 'huy')).toBe('viewer')
    expect(groupRole(group, 'khac')).toBeNull()
    expect(groupRole({ ownerId: 'chu' }, 'huy')).toBeNull()
  })

  it('chỉ Thủ quỹ ghi được', () => {
    expect(canWrite('treasurer')).toBe(true)
    expect(canWrite('viewer')).toBe(false)
    expect(canWrite(null)).toBe(false)
  })
})

describe('Danh sách Nhóm của một Tài khoản', () => {
  it('gộp Nhóm của mình (kể cả đã xoá) và Nhóm mình là Người xem chưa bị xoá', () => {
    const groups: { id: string; ownerId: string; roles: Record<string, string>; deletedAt?: number }[] = [
      { id: 'cua-minh', ownerId: 'u', roles: {} },
      { id: 'cua-minh-da-xoa', ownerId: 'u', roles: {}, deletedAt: 5 },
      { id: 'xem', ownerId: 'chu', roles: { u: 'viewer' } },
      { id: 'xem-da-xoa', ownerId: 'chu', roles: { u: 'viewer' }, deletedAt: 5 },
      { id: 'khong-vao-duoc', ownerId: 'chu', roles: { khac: 'viewer' } },
    ]
    expect(accountGroups(groups, 'u').map((g) => g.id)).toEqual(['cua-minh', 'cua-minh-da-xoa', 'xem'])
  })
})

describe('Email', () => {
  it('chuẩn hoá: bỏ khoảng trắng, viết thường', () => {
    expect(normalizeEmail('  Lap.A7@Gmail.COM ')).toBe('lap.a7@gmail.com')
  })

  it('nhận dạng email đơn giản', () => {
    expect(isEmail('lap@gmail.com')).toBe(true)
    expect(isEmail('lap@gmail')).toBe(false)
    expect(isEmail('lap gmail.com')).toBe(false)
    expect(isEmail('')).toBe(false)
  })
})

describe('Kiểm tra trước khi tạo Lời mời', () => {
  it('email hợp lệ, chưa vào Nhóm, Người chơi chưa Liên kết và chưa có Lời mời thì mời được', () => {
    expect(inviteProblem({ ...base, email: 'lap@gmail.com', playerId: 'p-lap' })).toBeNull()
    expect(inviteProblem({ ...base, email: 'moi@gmail.com' })).toBeNull()
  })

  it('email sai dạng', () => {
    expect(inviteProblem({ ...base, email: 'lap@' })).toEqual({ kind: 'invalidEmail' })
  })

  it('email đã vào Nhóm: là một Người xem (kèm tên Người chơi), không phân biệt hoa thường', () => {
    expect(inviteProblem({ ...base, email: ' HUY@gmail.com', playerId: 'p-lap' })).toEqual({ kind: 'alreadyInGroup', playerName: 'Huy' })
  })

  it('email đã vào Nhóm: là chính Thủ quỹ', () => {
    expect(inviteProblem({ ...base, email: 'tuan@gmail.com' })).toEqual({ kind: 'alreadyInGroup', playerName: 'Tuấn' })
  })

  it('Người chơi đã Liên kết thì không mời được', () => {
    expect(inviteProblem({ ...base, email: 'moi@gmail.com', playerId: 'p-huy' })).toEqual({ kind: 'playerLinked' })
  })

  it('Người chơi đã có Lời mời đang chờ thì không mời thêm được', () => {
    const invitations = [invitation({ email: 'lap@gmail.com', playerId: 'p-lap' })]
    expect(inviteProblem({ ...base, invitations, email: 'lap2@gmail.com', playerId: 'p-lap' })).toEqual({
      kind: 'playerInvited',
      email: 'lap@gmail.com',
    })
  })

  it('email đã có Lời mời đang chờ vào Nhóm thì không mời thêm được', () => {
    const invitations = [invitation({ kind: 'join', playerId: undefined, email: 'lap@gmail.com' })]
    expect(inviteProblem({ ...base, invitations, email: 'lap@gmail.com', playerId: 'p-nghia' })).toEqual({ kind: 'alreadyInvited' })
  })

  it('Lời mời đã bị từ chối hoặc đã huỷ không tính: mời lại được', () => {
    const invitations = [invitation({ status: 'declined' }), invitation({ id: 'i2', status: 'cancelled' })]
    expect(inviteProblem({ ...base, invitations, email: 'lap@gmail.com', playerId: 'p-lap' })).toBeNull()
  })

  it('Lời mời đang chờ của một Người chơi', () => {
    const invitations = [invitation({ id: 'cu', status: 'declined' }), invitation({ id: 'moi' })]
    expect(pendingInvitationOf(invitations, 'p-lap')?.id).toBe('moi')
    expect(pendingInvitationOf(invitations, 'p-nghia')).toBeUndefined()
  })
})
