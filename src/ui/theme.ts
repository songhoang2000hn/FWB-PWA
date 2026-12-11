// Giao diện sáng/tối: theo hệ thống (mặc định) hoặc Thủ quỹ chọn cố định, nhớ trong localStorage.
import { useCallback, useState } from 'react'
import { readLocal, writeLocal } from './storage'

export type ThemePreference = 'light' | 'dark' | 'system'

const KEY = 'fwb.theme'

export function readThemePreference(): ThemePreference {
  const value = readLocal(KEY)
  return value === 'light' || value === 'dark' ? value : 'system'
}

/** Gắn lựa chọn lên `<html data-theme>`; CSS trong theme.css đọc thuộc tính này. */
export function applyThemePreference(preference: ThemePreference): void {
  const root = document.documentElement
  if (preference === 'system') delete root.dataset.theme
  else root.dataset.theme = preference
  applyStatusBarColor(preference)
}

/** Màu thanh trạng thái (meta theme-color): xanh thương hiệu ở chế độ sáng, trùng nền ở chế độ tối. */
const STATUS_BAR = { light: '#002D5C', dark: '#0b1726' } as const

/**
 * index.html có hai thẻ theme-color theo `prefers-color-scheme` cho chế độ theo hệ thống.
 * Khi Thủ quỹ chọn cố định sáng/tối, cả hai thẻ cùng mang màu của lựa chọn đó.
 */
function applyStatusBarColor(preference: ThemePreference): void {
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((meta) => {
    const scheme = meta.media.includes('dark') ? 'dark' : 'light'
    meta.content = STATUS_BAR[preference === 'system' ? scheme : preference]
  })
}

/** Lựa chọn giao diện hiện tại và hàm đổi (áp dụng ngay và ghi nhớ). */
export function useThemePreference(): [ThemePreference, (preference: ThemePreference) => void] {
  const [preference, setPreference] = useState(readThemePreference)
  const change = useCallback((next: ThemePreference) => {
    applyThemePreference(next)
    writeLocal(KEY, next)
    setPreference(next)
  }, [])
  return [preference, change]
}
