import { describe, expect, it } from 'vitest'
import type { Group } from '../../data'
import { splitGroups, visibleGroups } from './groupList'

function group(id: string, name: string): Group {
  return {
    id,
    name,
    ownerId: 'u',
    opening: { date: '2026-01-01', balance: 0, shuttleCount: 0, shuttleValue: 0 },
    createdAt: null,
  } as unknown as Group
}

const groups = [
  group('a', 'Nhóm sáng Chủ nhật'),
  group('b', 'Cầu lông tối thứ Ba'),
  group('c', 'Đội cầu công ty'),
  group('d', 'Ánh Dương'),
  group('e', 'Bạn bè'),
]

const names = (list: Group[]) => list.map((g) => g.name)

describe('visibleGroups', () => {
  it('Nhóm đang xem đứng đầu, còn lại theo tên A–Z tiếng Việt', () => {
    expect(names(visibleGroups(groups, 'c', ''))).toEqual([
      'Đội cầu công ty',
      'Ánh Dương',
      'Bạn bè',
      'Cầu lông tối thứ Ba',
      'Nhóm sáng Chủ nhật',
    ])
  })

  it('không có Nhóm đang xem thì chỉ theo tên', () => {
    expect(names(visibleGroups(groups, undefined, ''))).toEqual([
      'Ánh Dương',
      'Bạn bè',
      'Cầu lông tối thứ Ba',
      'Đội cầu công ty',
      'Nhóm sáng Chủ nhật',
    ])
  })

  it('lọc theo tên, không phân biệt hoa thường, bỏ khoảng trắng thừa', () => {
    expect(names(visibleGroups(groups, 'c', '  CẦU '))).toEqual(['Đội cầu công ty', 'Cầu lông tối thứ Ba'])
    expect(names(visibleGroups(groups, 'c', 'chủ nhật'))).toEqual(['Nhóm sáng Chủ nhật'])
    expect(visibleGroups(groups, 'c', 'không có')).toEqual([])
  })

  it('không đổi mảng đầu vào', () => {
    const copy = [...groups]
    visibleGroups(groups, 'c', '')
    expect(groups).toEqual(copy)
  })
})

describe('splitGroups', () => {
  it('chưa có Xoá Nhóm thì mọi Nhóm đều đang dùng', () => {
    expect(splitGroups(groups)).toEqual({ active: groups, deleted: [] })
  })
})
