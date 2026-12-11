import { describe, expect, it } from 'vitest'
import { defaultParticipants, isMember, membershipProblem, membershipStatus, nextMonth, overlappingMemberships, previousMonth } from './index'
import { aGroup } from './testing/groupBuilder'

describe('Tư cách theo tháng', () => {
  const { memberships } = aGroup()
    .member('An', '2026-03')
    .member('Bình', '2026-01', '2026-04')
    .membership('Bình', '2026-08', null)
    .player('Khách')
    .build()

  it('Thành viên cố định từ tháng bắt đầu Kỳ thành viên, không phải trước đó', () => {
    expect(isMember(memberships, 'An', '2026-02')).toBe(false)
    expect(isMember(memberships, 'An', '2026-03')).toBe(true)
    expect(isMember(memberships, 'An', '2027-12')).toBe(true)
  })

  it('Rời nhóm: vẫn là Thành viên cố định đến hết tháng kết thúc, sau đó là Khách', () => {
    expect(isMember(memberships, 'Bình', '2026-04')).toBe(true)
    expect(isMember(memberships, 'Bình', '2026-05')).toBe(false)
    expect(isMember(memberships, 'Bình', '2026-07')).toBe(false)
  })

  it('Kỳ thành viên mới sau khi Rời nhóm', () => {
    expect(isMember(memberships, 'Bình', '2026-08')).toBe(true)
  })

  it('Người chơi không có Kỳ thành viên nào là Khách', () => {
    expect(isMember(memberships, 'Khách', '2026-03')).toBe(false)
  })
})

describe('Kỳ thành viên chồng lấn', () => {
  const { memberships } = aGroup()
    .player('An')
    .membership('An', '2026-01', '2026-04', { id: 'an-1' })
    .membership('An', '2026-08', null, { id: 'an-2' })
    .player('Bình')
    .membership('Bình', '2026-01', null, { id: 'binh-1' })
    .build()

  const ids = (candidate: Parameters<typeof overlappingMemberships>[1]) =>
    overlappingMemberships(memberships, candidate).map((m) => m.id)

  it('Kỳ thành viên mới nằm gọn trong khoảng trống giữa hai Kỳ thành viên thì không chồng lấn', () => {
    expect(ids({ playerId: 'An', startMonth: '2026-05', endMonth: '2026-07' })).toEqual([])
  })

  it('chung một tháng ở đầu hoặc cuối là chồng lấn', () => {
    expect(ids({ playerId: 'An', startMonth: '2026-04', endMonth: '2026-06' })).toEqual(['an-1'])
    expect(ids({ playerId: 'An', startMonth: '2026-06', endMonth: '2026-08' })).toEqual(['an-2'])
  })

  it('Kỳ thành viên còn mở chồng lấn mọi Kỳ thành viên về sau', () => {
    expect(ids({ playerId: 'An', startMonth: '2026-05', endMonth: null })).toEqual(['an-2'])
    expect(ids({ playerId: 'An', startMonth: '2025-01', endMonth: null })).toEqual(['an-1', 'an-2'])
  })

  it('chỉ so với Kỳ thành viên của cùng Người chơi', () => {
    expect(ids({ playerId: 'Cường', startMonth: '2026-01', endMonth: null })).toEqual([])
  })

  it('khi sửa, không so Kỳ thành viên với chính nó', () => {
    expect(ids({ id: 'an-1', playerId: 'An', startMonth: '2026-01', endMonth: '2026-07' })).toEqual([])
    expect(ids({ id: 'an-1', playerId: 'An', startMonth: '2026-01', endMonth: null })).toEqual(['an-2'])
  })
})

describe('Người tham gia mặc định khi tạo Buổi chơi', () => {
  const group = aGroup()
    .member('An', '2026-01')
    .player('Khách')
    .member('Bình', '2026-01', '2026-03')
    .member('Cường', '2026-04')
    .build()

  it('mọi Thành viên cố định của tháng của ngày Buổi chơi, có mặt, theo thứ tự Danh bạ', () => {
    expect(defaultParticipants(group, '2026-03-31')).toEqual([
      { playerId: 'An', status: 'present', personalCosts: [], paid: false },
      { playerId: 'Bình', status: 'present', personalCosts: [], paid: false },
    ])
  })

  it('người đã Rời nhóm không còn được thêm sẵn; người mới vào thì có', () => {
    expect(defaultParticipants(group, '2026-04-01').map((p) => p.playerId)).toEqual(['An', 'Cường'])
  })

  it('không có Thành viên cố định nào thì danh sách rỗng', () => {
    expect(defaultParticipants(group, '2025-12-31')).toEqual([])
  })
})

describe('Tư cách của Người chơi trong Danh bạ theo một tháng', () => {
  const { memberships } = aGroup()
    .player('An')
    .membership('An', '2026-01', null, { id: 'an-1' })
    .player('Bình')
    .membership('Bình', '2026-01', '2026-02', { id: 'binh-1' })
    .membership('Bình', '2026-03', '2026-06', { id: 'binh-2' })
    .membership('Bình', '2026-09', null, { id: 'binh-3' })
    .player('Khách')
    .build()

  const status = (playerId: string, month: string) => {
    const s = membershipStatus(memberships, playerId, month)
    return 'membership' in s ? { kind: s.kind, id: s.membership.id } : { kind: s.kind }
  }

  it('đang trong Kỳ thành viên là Thành viên cố định của tháng đó (kể cả đã hẹn Rời nhóm)', () => {
    expect(status('An', '2026-04')).toEqual({ kind: 'member', id: 'an-1' })
    expect(status('Bình', '2026-06')).toEqual({ kind: 'member', id: 'binh-2' })
  })

  it('chưa đến Kỳ thành viên sắp tới: sắp vào, theo Kỳ thành viên gần nhất', () => {
    expect(status('Bình', '2026-07')).toEqual({ kind: 'upcoming', id: 'binh-3' })
    expect(status('An', '2025-12')).toEqual({ kind: 'upcoming', id: 'an-1' })
  })

  it('đã Rời nhóm và chưa có Kỳ thành viên mới: theo Kỳ thành viên kết thúc gần nhất', () => {
    const { memberships: left } = aGroup()
      .player('Cường')
      .membership('Cường', '2026-01', '2026-02', { id: 'c-1' })
      .membership('Cường', '2026-04', '2026-05', { id: 'c-2' })
      .build()
    const s = membershipStatus(left, 'Cường', '2026-08')
    expect(s.kind).toBe('left')
    expect('membership' in s && s.membership.id).toBe('c-2')
  })

  it('chưa từng có Kỳ thành viên là Khách', () => {
    expect(status('Khách', '2026-04')).toEqual({ kind: 'guest' })
  })
})

describe('Kiểm tra Kỳ thành viên trước khi lưu', () => {
  const { memberships } = aGroup()
    .player('An')
    .membership('An', '2026-01', '2026-04', { id: 'an-1' })
    .membership('An', '2026-08', null, { id: 'an-2' })
    .build()

  it('hợp lệ thì không có vấn đề', () => {
    expect(membershipProblem(memberships, { playerId: 'An', startMonth: '2026-05', endMonth: '2026-07' })).toBeNull()
  })

  it('tháng kết thúc trước tháng bắt đầu', () => {
    expect(membershipProblem(memberships, { playerId: 'An', startMonth: '2026-06', endMonth: '2026-05' })).toEqual({
      kind: 'endBeforeStart',
    })
  })

  it('chồng lấn Kỳ thành viên khác của cùng Người chơi', () => {
    expect(membershipProblem(memberships, { playerId: 'An', startMonth: '2026-05', endMonth: null })).toEqual({
      kind: 'overlap',
      memberships: [memberships[1]],
    })
  })

  it('Huỷ Rời nhóm (bỏ tháng kết thúc) chồng lấn Kỳ thành viên về sau', () => {
    expect(membershipProblem(memberships, { id: 'an-1', playerId: 'An', startMonth: '2026-01', endMonth: null })).toEqual({
      kind: 'overlap',
      memberships: [memberships[1]],
    })
  })
})

describe('Tháng liền trước và liền sau', () => {
  it('qua năm mới', () => {
    expect(nextMonth('2026-12')).toBe('2027-01')
    expect(previousMonth('2027-01')).toBe('2026-12')
  })

  it('trong năm', () => {
    expect(nextMonth('2026-03')).toBe('2026-04')
    expect(previousMonth('2026-10')).toBe('2026-09')
  })
})
