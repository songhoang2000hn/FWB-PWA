import { describe, expect, it } from 'vitest'
import { isMember } from './index'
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
