// Gọi thẳng REST của Firebase emulator (project demo-fwb) để chuẩn bị dữ liệu cho E2E.
// `Authorization: Bearer owner` bỏ qua Security Rules — chỉ emulator nhận header này.

export const PROJECT_ID = 'demo-fwb'
export const AUTH_EMULATOR = 'http://127.0.0.1:9099'
export const FIRESTORE_EMULATOR = 'http://127.0.0.1:8080'
const API_KEY = 'demo-api-key'
const OWNER = { Authorization: 'Bearer owner' }

async function call(url: string, init: RequestInit): Promise<Response> {
  const response = await fetch(url, init)
  if (!response.ok) throw new Error(`${init.method ?? 'GET'} ${url} → ${response.status}: ${await response.text()}`)
  return response
}

/**
 * Xoá sạch dữ liệu Firestore và mọi tài khoản trên Auth emulator.
 * Chỉ gọi khi không có test nào đang chạy song song (ví dụ global setup), vì nó xoá cả dữ liệu của test khác.
 */
export async function clearEmulatorData(): Promise<void> {
  await call(`${FIRESTORE_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/databases/(default)/documents`, { method: 'DELETE' })
  await call(`${AUTH_EMULATOR}/emulator/v1/projects/${PROJECT_ID}/accounts`, { method: 'DELETE' })
}

/** Một tài khoản Google giả trên Auth emulator. */
export interface TestUser {
  email: string
  name: string
}

/** Tài khoản chưa từng dùng, để mỗi test có dữ liệu riêng và chạy song song được. */
export function uniqueUser(label = 'thu-quy'): TestUser {
  const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`
  return { email: `${label}-${id}@example.com`, name: `Thủ quỹ ${id}` }
}

/** Tạo sẵn tài khoản Google trên Auth emulator (chưa đăng nhập trên trình duyệt); trả về uid. */
export async function createGoogleAccount(user: TestUser): Promise<string> {
  const idToken = JSON.stringify({ sub: user.email, email: user.email, email_verified: true, name: user.name })
  const response = await call(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=${API_KEY}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      postBody: `id_token=${encodeURIComponent(idToken)}&providerId=google.com`,
      requestUri: 'http://localhost',
      returnSecureToken: true,
    }),
  })
  return ((await response.json()) as { localId: string }).localId
}

/** uid của tài khoản có email này trên Auth emulator. */
export async function lookupUid(email: string): Promise<string> {
  const response = await call(`${AUTH_EMULATOR}/identitytoolkit.googleapis.com/v1/projects/${PROJECT_ID}/accounts:lookup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...OWNER },
    body: JSON.stringify({ email: [email] }),
  })
  const users = ((await response.json()) as { users?: { localId: string }[] }).users ?? []
  if (!users[0]) throw new Error(`Không có tài khoản ${email} trên Auth emulator.`)
  return users[0].localId
}

/** Mở sổ của một Nhóm, giống kiểu `Opening` của module domain. */
export interface SeedOpening {
  date: string
  balance: number
  shuttleCount: number
  shuttleValue: number
}

/** Tạo nhanh một Nhóm đã Mở sổ cho `ownerId`, ghi thẳng vào Firestore emulator; trả về id Nhóm. */
export async function seedGroup(
  ownerId: string,
  { name, opening }: { name: string; opening: SeedOpening },
): Promise<string> {
  const integer = (value: number) => ({ integerValue: String(value) })
  const response = await call(`${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/groups`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...OWNER },
    body: JSON.stringify({
      fields: {
        name: { stringValue: name },
        ownerId: { stringValue: ownerId },
        roles: { mapValue: { fields: {} } },
        opening: {
          mapValue: {
            fields: {
              date: { stringValue: opening.date },
              balance: integer(opening.balance),
              shuttleCount: integer(opening.shuttleCount),
              shuttleValue: integer(opening.shuttleValue),
            },
          },
        },
        createdAt: { timestampValue: new Date().toISOString() },
      },
    }),
  })
  const { name: path } = (await response.json()) as { name: string }
  return path.split('/').pop()!
}
