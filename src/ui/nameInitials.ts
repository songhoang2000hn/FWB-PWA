/**
 * Chữ viết tắt của tên: chữ cái đầu của từ đầu và từ cuối (`Nguyễn Tiến Tài` → `NT`), tên một từ thì
 * một chữ (`Minh` → `M`). Bỏ qua phần trong ngoặc (`Minh (Tú)` → `M`).
 */
export function nameInitials(name: string): string {
  const words = name
    .replace(/\(.*?\)/g, ' ')
    .split(/\s+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean)
  if (words.length === 0) return '?'
  const first = words[0]!.charAt(0)
  const last = words.length > 1 ? words.at(-1)!.charAt(0) : ''
  return (first + last).toLocaleUpperCase('vi')
}
