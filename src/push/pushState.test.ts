import { describe, expect, it } from 'vitest'
import { isIos, pushCardState, type PushEnvironment } from './pushState'

const base: PushEnvironment = { configured: true, ios: false, standalone: false, supported: true, permission: 'default' }

describe('thẻ Bật thông báo trên máy này', () => {
  it('chưa bật: có nút Bật', () => {
    expect(pushCardState(base)).toBe('off')
  })

  it('đã bật thì ẩn; bị chặn thì một dòng hướng dẫn', () => {
    expect(pushCardState({ ...base, permission: 'granted' })).toBe('hidden')
    expect(pushCardState({ ...base, permission: 'denied' })).toBe('blocked')
  })

  it('iPhone chưa Thêm vào Màn hình chính: hướng dẫn cài, kể cả khi Safari chưa có Push API', () => {
    expect(pushCardState({ ...base, ios: true, supported: false })).toBe('iosInstall')
    expect(pushCardState({ ...base, ios: true, standalone: true })).toBe('off')
  })

  it('push tắt (thiếu cấu hình) hoặc trình duyệt không hỗ trợ: ẩn', () => {
    expect(pushCardState({ ...base, configured: false })).toBe('hidden')
    expect(pushCardState({ ...base, configured: false, ios: true })).toBe('hidden')
    expect(pushCardState({ ...base, supported: false })).toBe('hidden')
  })

  it('nhận ra iPhone, iPad (cả iPadOS báo là Mac)', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 5)).toBe(true)
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true)
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false)
    expect(isIos('Mozilla/5.0 (Linux; Android 14; Pixel 7)', 5)).toBe(false)
  })
})
