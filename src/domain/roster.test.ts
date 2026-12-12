import { describe, expect, it } from 'vitest'
import { deriveLedger, isPlayerReferenced, linkedPlayer, playerHistory, playerNameTaken } from './index'
import { absentNotCounted, aGroup, present } from './testing/groupBuilder'

describe('Người chơi đã được tham chiếu (không xoá được)', () => {
  const group = aGroup()
    .member('An', '2026-01')
    .player('Bình')
    .player('Cường')
    .player('Dũng')
    .player('Mới')
    .monthlyFee('2026-01', 100_000, { Cường: '2026-01-05' })
    .session({ date: '2026-01-06', participants: [present('An'), present('Bình')] })
    .monthlyFee('2026-02', null, { Dũng: '2026-02-03' })
    .build()

  it('có Kỳ thành viên thì đã được tham chiếu', () => {
    expect(isPlayerReferenced(group, 'An')).toBe(true)
  })

  it('là Người tham gia của một Buổi chơi thì đã được tham chiếu', () => {
    expect(isPlayerReferenced(group, 'Bình')).toBe(true)
  })

  it('đã được đánh dấu đóng Phí tháng thì đã được tham chiếu, kể cả tháng chưa có mức', () => {
    expect(isPlayerReferenced(group, 'Cường')).toBe(true)
    expect(isPlayerReferenced(group, 'Dũng')).toBe(true)
  })

  it('chưa có trong bản ghi nào thì xoá được', () => {
    expect(isPlayerReferenced(group, 'Mới')).toBe(false)
  })
})

describe('Tên Người chơi trùng trong Danh bạ', () => {
  const { players } = aGroup().player('Văn Hoàng').player('Minh').build()

  it('trùng tên, không phân biệt hoa thường và khoảng trắng thừa', () => {
    expect(playerNameTaken(players, 'Văn Hoàng')).toBe(true)
    expect(playerNameTaken(players, '  văn   hoàng ')).toBe(true)
  })

  it('tên khác thì không trùng', () => {
    expect(playerNameTaken(players, 'Văn Hoà')).toBe(false)
  })

  it('khi sửa, không so với chính Người chơi đó', () => {
    expect(playerNameTaken(players, 'văn hoàng', 'Văn Hoàng')).toBe(false)
    expect(playerNameTaken(players, 'Minh', 'Văn Hoàng')).toBe(true)
  })
})

describe('Lịch sử của một Người chơi', () => {
  const group = aGroup({ date: '2026-01-01' })
    .player('An')
    .membership('An', '2026-03', null, { id: 'an-2' })
    .membership('An', '2026-01', '2026-01', { id: 'an-1' })
    .player('Bình')
    .monthlyFee('2026-01', 100_000, { An: '2026-01-10' })
    .monthlyFee('2026-03', 120_000, { An: '2026-03-02' })
    .session({ id: 's1', date: '2026-02-05', courtFee: 200_000, shuttlesUsed: 0, participants: [present('An'), present('Bình')] })
    .session({ id: 's2', date: '2026-03-05', courtFee: 300_000, participants: [present('An'), absentNotCounted('Bình')] })
    .session({ id: 's3', date: '2026-03-06', courtFee: 100_000, participants: [present('Bình')] })
    .build()
  const ledger = deriveLedger(group, '2026-04-15')
  const history = playerHistory(group, ledger, 'An')

  it('các Kỳ thành viên, mới nhất trước', () => {
    expect(history.memberships.map((m) => m.id)).toEqual(['an-2', 'an-1'])
  })

  it('các Buổi chơi đã tham gia, mới nhất trước, kèm Phần chia và tư cách tại Buổi chơi đó', () => {
    expect(history.sessions.map((s) => [s.sessionId, s.share.role, s.share.share, s.unsettled])).toEqual([
      ['s2', 'member', 300_000, true],
      ['s1', 'guest', 100_000, false],
    ])
  })

  it('Phí tháng đã đóng, mới nhất trước, kèm ngày đóng và mức Phí tháng hiệu lực', () => {
    expect(history.monthlyFeesPaid).toEqual([
      { month: '2026-03', paidOn: '2026-03-02', amount: 120_000 },
      { month: '2026-01', paidOn: '2026-01-10', amount: 100_000 },
    ])
  })

  it('Công nợ hiện tại lấy từ trạng thái sổ', () => {
    // Phí tháng 4 chưa đóng (theo mức tháng 3) và Phần chia Buổi chơi s1 khi còn là Khách.
    expect(history.debt?.total).toBe(220_000)
    expect(history.debt).toEqual(ledger.debts.find((d) => d.playerId === 'An'))
  })

  it('Người chơi chưa có gì thì mọi phần đều rỗng', () => {
    const empty = playerHistory(group, ledger, 'Không có')
    expect(empty).toEqual({ memberships: [], sessions: [], monthlyFeesPaid: [], debt: null })
  })
})

describe('Người chơi Liên kết với một Tài khoản (Người chơi của tôi)', () => {
  const { players } = aGroup()
    .player('An', { accountId: 'uid-thu-quy' })
    .player('Bình', { accountId: 'uid-nguoi-xem' })
    .player('Cường')
    .build()

  it('tìm được Người chơi có accountId là uid của mình', () => {
    expect(linkedPlayer(players, 'uid-thu-quy')?.name).toBe('An')
    expect(linkedPlayer(players, 'uid-nguoi-xem')?.name).toBe('Bình')
  })

  it('Tài khoản chưa Liên kết thì không có Người chơi nào', () => {
    expect(linkedPlayer(players, 'uid-khac')).toBeUndefined()
    expect(linkedPlayer([], 'uid-thu-quy')).toBeUndefined()
  })
})
