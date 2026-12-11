import { clearEmulatorData } from './support/emulators.ts'

// Bắt đầu từ emulator sạch. Trong lúc chạy, mỗi test dùng một tài khoản riêng (uniqueUser) nên
// không cần xoá dữ liệu giữa các test và các test chạy song song được.
export default async function globalSetup() {
  await clearEmulatorData()
}
