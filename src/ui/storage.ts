// localStorage có thể bị chặn (chế độ riêng tư, hết dung lượng): mọi thao tác đều bọc try/catch
// và lỗi chỉ làm app quên lựa chọn, không làm hỏng màn hình.

export function readLocal(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

export function writeLocal(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Bỏ qua: chỉ mất phần ghi nhớ.
  }
}

export function removeLocal(key: string): void {
  try {
    localStorage.removeItem(key)
  } catch {
    // Bỏ qua.
  }
}
