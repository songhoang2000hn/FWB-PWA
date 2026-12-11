import { describe, expect, it } from 'vitest'
import { LIST_BATCH, initialShown, nextShown } from './incrementalList'

describe('hiện dần danh sách dài', () => {
  it('lúc đầu hiện 20 dòng, hoặc tất cả nếu ít hơn', () => {
    expect(LIST_BATCH).toBe(20)
    expect(initialShown(45)).toBe(20)
    expect(initialShown(7)).toBe(7)
    expect(initialShown(0)).toBe(0)
  })

  it('mỗi lần hiện thêm 20 dòng, cho đến hết', () => {
    expect(nextShown(20, 45)).toBe(40)
    expect(nextShown(40, 45)).toBe(45)
    expect(nextShown(45, 45)).toBe(45)
  })
})
