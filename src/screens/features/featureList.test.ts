import { describe, expect, it } from 'vitest'
import { DEFAULT_PINNED, FEATURES, MAX_PINNED, normalizePinned, parsePinned, pinnedFeatures, togglePinned, visibleFeatures } from './featureList'

describe('ghim lối tắt Tổng quan', () => {
  const defaults = ['fundQr', 'roster', 'otherTransactions']

  it('mặc định ghim Danh bạ, Giao dịch khác và QR Quỹ', () => {
    expect(DEFAULT_PINNED).toEqual(['roster', 'otherTransactions', 'fundQr'])
    expect(parsePinned(null)).toEqual(defaults)
  })

  it('dữ liệu đã lưu hỏng hoặc không phải mảng thì dùng mặc định', () => {
    expect(parsePinned('{not json')).toEqual(defaults)
    expect(parsePinned('"roster"')).toEqual(defaults)
    expect(parsePinned('null')).toEqual(defaults)
  })

  it('giữ lựa chọn đã lưu, kể cả khi bỏ ghim hết', () => {
    expect(parsePinned('["debts"]')).toEqual(['debts'])
    expect(parsePinned('[]')).toEqual([])
    // Lựa chọn lưu trước khi có QR Quỹ vẫn đọc được như cũ, không tự thêm QR Quỹ.
    expect(parsePinned('["roster","otherTransactions"]')).toEqual(['roster', 'otherTransactions'])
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
    expect(pinnedFeatures(['otherTransactions', 'fundQr', 'groupSettings']).map((f) => f.short)).toEqual(['Sửa Nhóm', 'QR Quỹ', 'Giao dịch'])
  })
})

describe('tính năng theo vai trò', () => {
  it('Người xem chỉ thấy Danh bạ, Sổ, Công nợ, QR Quỹ và Giao dịch khác', () => {
    expect(visibleFeatures(false).map((f) => f.id)).toEqual(['fundQr', 'roster', 'ledger', 'debts', 'otherTransactions'])
    expect(visibleFeatures(true).map((f) => f.id)).toContain('accounts')
  })

  it('Người xem không thấy chip lối tắt của tính năng chỉ dành cho Thủ quỹ', () => {
    expect(pinnedFeatures(['groupSettings', 'roster', 'cashCount'], false).map((f) => f.id)).toEqual(['roster'])
    expect(pinnedFeatures(['groupSettings', 'roster', 'cashCount']).map((f) => f.id)).toEqual(['groupSettings', 'roster', 'cashCount'])
  })
})
