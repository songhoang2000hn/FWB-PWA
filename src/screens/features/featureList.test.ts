import { describe, expect, it } from 'vitest'
import { DEFAULT_PINNED, FEATURES, MAX_PINNED, normalizePinned, parsePinned, pinnedFeatures, togglePinned } from './featureList'

describe('ghim lối tắt Tổng quan', () => {
  it('mặc định ghim Danh bạ và Giao dịch khác', () => {
    expect(DEFAULT_PINNED).toEqual(['roster', 'otherTransactions'])
    expect(parsePinned(null)).toEqual(['roster', 'otherTransactions'])
  })

  it('dữ liệu đã lưu hỏng hoặc không phải mảng thì dùng mặc định', () => {
    expect(parsePinned('{not json')).toEqual(['roster', 'otherTransactions'])
    expect(parsePinned('"roster"')).toEqual(['roster', 'otherTransactions'])
    expect(parsePinned('null')).toEqual(['roster', 'otherTransactions'])
  })

  it('giữ lựa chọn đã lưu, kể cả khi bỏ ghim hết', () => {
    expect(parsePinned('["debts"]')).toEqual(['debts'])
    expect(parsePinned('[]')).toEqual([])
  })

  it('bỏ id không có, bỏ trùng, xếp theo thứ tự danh sách, tối đa 4 mục', () => {
    expect(normalizePinned(['cashCount', 'nope', 42, 'roster', 'roster'])).toEqual(['roster', 'cashCount'])
    expect(normalizePinned(FEATURES.map((f) => f.id).reverse())).toEqual(FEATURES.slice(0, MAX_PINNED).map((f) => f.id))
  })

  it('ghim thêm thì xếp theo thứ tự danh sách; bấm lại thì bỏ ghim', () => {
    expect(togglePinned(['roster', 'otherTransactions'], 'ledger')).toEqual({ pinned: ['roster', 'ledger', 'otherTransactions'], full: false })
    expect(togglePinned(['roster', 'otherTransactions'], 'roster')).toEqual({ pinned: ['otherTransactions'], full: false })
  })

  it('đã đủ 4 mục thì không ghim thêm, vẫn bỏ ghim được', () => {
    const full = ['roster', 'ledger', 'debts', 'otherTransactions']
    expect(togglePinned(full, 'cashCount')).toEqual({ pinned: full, full: true })
    expect(togglePinned(full, 'debts')).toEqual({ pinned: ['roster', 'ledger', 'otherTransactions'], full: false })
  })

  it('lối tắt theo thứ tự danh sách', () => {
    expect(pinnedFeatures(['otherTransactions', 'groupSettings']).map((f) => f.short)).toEqual(['Sửa Nhóm', 'Giao dịch'])
  })
})
