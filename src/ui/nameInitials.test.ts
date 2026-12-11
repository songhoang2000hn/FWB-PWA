import { describe, expect, it } from 'vitest'
import { nameInitials } from './nameInitials'

describe('nameInitials', () => {
  it('lấy chữ đầu của từ đầu và từ cuối', () => {
    expect(nameInitials('Nguyễn Tiến Tài')).toBe('NT')
    expect(nameInitials('Văn Hoàng')).toBe('VH')
    expect(nameInitials('đức anh')).toBe('ĐA')
  })

  it('tên một từ thì một chữ, bỏ phần trong ngoặc', () => {
    expect(nameInitials('Minh')).toBe('M')
    expect(nameInitials('Minh (Tú)')).toBe('M')
    expect(nameInitials('  ')).toBe('?')
  })
})
