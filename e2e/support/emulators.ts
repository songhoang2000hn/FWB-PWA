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

/**
 * Tạo nhanh một Nhóm đã Mở sổ cho `ownerId`, ghi thẳng vào Firestore emulator; trả về id Nhóm.
 * Có `deletedAt` thì Nhóm đã bị Xoá Nhóm (xoá mềm) vào lúc đó.
 */
export async function seedGroup(
  ownerId: string,
  { name, opening, deletedAt }: { name: string; opening: SeedOpening; deletedAt?: Date },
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
        ...(deletedAt ? { deletedAt: { timestampValue: deletedAt.toISOString() } } : {}),
      },
    }),
  })
  const { name: path } = (await response.json()) as { name: string }
  return path.split('/').pop()!
}

/** Xoá Nhóm (ghi `deletedAt`) thẳng trên Firestore emulator, như khi xoá từ một máy khác. */
export async function markGroupDeleted(groupId: string, deletedAt = new Date()): Promise<void> {
  await call(
    `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/groups/${groupId}?updateMask.fieldPaths=deletedAt`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...OWNER },
      body: JSON.stringify({ fields: { deletedAt: { timestampValue: deletedAt.toISOString() } } }),
    },
  )
}

/** Đổi giá trị JS sang dạng giá trị của Firestore REST (số nguyên, chuỗi, null, mảng, map). */
function toFirestoreValue(value: unknown): unknown {
  if (value === null) return { nullValue: null }
  if (typeof value === 'string') return { stringValue: value }
  if (typeof value === 'boolean') return { booleanValue: value }
  if (typeof value === 'number') return Number.isInteger(value) ? { integerValue: String(value) } : { doubleValue: value }
  if (Array.isArray(value)) return { arrayValue: { values: value.map(toFirestoreValue) } }
  if (value instanceof Date) return { timestampValue: value.toISOString() }
  if (typeof value === 'object') return { mapValue: { fields: toFirestoreFields(value as Record<string, unknown>) } }
  throw new Error(`Không đổi được giá trị ${String(value)} sang Firestore.`)
}

function toFirestoreFields(record: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(record).filter(([, v]) => v !== undefined).map(([k, v]) => [k, toFirestoreValue(v)]))
}

/**
 * Ghi thẳng một bản ghi gốc vào subcollection `collection` của Nhóm (players, memberships, sessions...),
 * kèm `createdAt`; `id` cho trước thì dùng làm id tài liệu. Trả về id tài liệu.
 */
export async function seedRecord(
  groupId: string,
  collection: string,
  fields: Record<string, unknown>,
  id?: string,
): Promise<string> {
  const base = `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/groups/${groupId}/${collection}`
  const response = await call(id ? `${base}?documentId=${encodeURIComponent(id)}` : base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...OWNER },
    body: JSON.stringify({
      fields: { ...toFirestoreFields(fields), createdAt: { timestampValue: new Date().toISOString() } },
    }),
  })
  const { name: path } = (await response.json()) as { name: string }
  return path.split('/').pop()!
}

/** Thêm Người chơi vào Danh bạ; trả về id. */
export function seedPlayer(groupId: string, name: string, note?: string): Promise<string> {
  return seedRecord(groupId, 'players', { name, note })
}

/** Thêm Kỳ thành viên (`endMonth` null là còn mở); trả về id. */
export function seedMembership(groupId: string, playerId: string, startMonth: string, endMonth: string | null = null): Promise<string> {
  return seedRecord(groupId, 'memberships', { playerId, startMonth, endMonth })
}

/** Phí tháng của một tháng: mức (null là theo tháng trước) và ai đã đóng ngày nào. */
export function seedMonthlyFee(groupId: string, month: string, amount: number | null, paidOn: Record<string, string> = {}): Promise<string> {
  return seedRecord(groupId, 'monthlyFees', { month, amount, paidOn }, month)
}

/** Người tham gia khi seed Buổi chơi. */
export interface SeedParticipant {
  playerId: string
  status?: 'present' | 'absentCounted' | 'absentNotCounted'
  paid?: boolean
  personalCosts?: { id: string; description: string; amount: number }[]
}

/**
 * Thêm Buổi chơi; `shuttlesUsed` bỏ trống là Chưa chốt cầu. `playTime` bỏ trống thì tài liệu không
 * có Giờ chơi, như Buổi chơi tạo trước khi có Giờ chơi (đọc ra là 18:30–20:30). Trả về id.
 */
export function seedSession(
  groupId: string,
  input: {
    date: string
    playTime?: { start: string; end: string }
    courtFee: number
    shuttlesUsed?: number | null
    sharedCosts?: { id: string; description: string; amount: number }[]
    participants: SeedParticipant[]
  },
): Promise<string> {
  return seedRecord(groupId, 'sessions', {
    date: input.date,
    playTime: input.playTime,
    courtFee: input.courtFee,
    shuttlesUsed: input.shuttlesUsed ?? null,
    sharedCosts: input.sharedCosts ?? [],
    participants: input.participants.map((p) => ({
      playerId: p.playerId,
      status: p.status ?? 'present',
      personalCosts: p.personalCosts ?? [],
      paid: p.paid ?? false,
    })),
  })
}

/** Thêm Lần nhập cầu (`amount` là tổng tiền Quỹ chi); trả về id. */
export function seedShuttlePurchase(
  groupId: string,
  input: { date: string; tubes: number; looseShuttles?: number; amount: number },
): Promise<string> {
  return seedRecord(groupId, 'shuttlePurchases', {
    date: input.date,
    tubes: input.tubes,
    looseShuttles: input.looseShuttles ?? 0,
    amount: input.amount,
  })
}

/** Thêm Giao dịch khác (`amount` dương, chiều thu/chi ở `direction`); trả về id. */
export function seedOtherTransaction(
  groupId: string,
  input: { date: string; direction: 'income' | 'expense'; description: string; amount: number },
): Promise<string> {
  return seedRecord(groupId, 'otherTransactions', input)
}

/** Thêm Điều chỉnh (`amount` có dấu: dương là thu, âm là chi); trả về id. */
export function seedAdjustment(groupId: string, input: { date: string; amount: number; note?: string }): Promise<string> {
  return seedRecord(groupId, 'adjustments', input)
}

/** Một bản ghi đọc từ Firestore emulator: id tài liệu và các trường đã đổi về giá trị JS. */
export interface StoredRecord {
  id: string
  fields: Record<string, unknown>
}

/** Đổi giá trị Firestore REST về giá trị JS (ngược với `toFirestoreValue`; timestamp giữ dạng chuỗi ISO). */
function fromFirestoreValue(value: Record<string, unknown>): unknown {
  if ('nullValue' in value) return null
  if ('stringValue' in value) return value.stringValue
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return value.doubleValue
  if ('timestampValue' in value) return value.timestampValue
  if ('arrayValue' in value) {
    const values = (value.arrayValue as { values?: Record<string, unknown>[] }).values ?? []
    return values.map(fromFirestoreValue)
  }
  if ('mapValue' in value) return fromFirestoreFields((value.mapValue as { fields?: Record<string, Record<string, unknown>> }).fields ?? {})
  throw new Error(`Không đọc được giá trị Firestore ${JSON.stringify(value)}.`)
}

function fromFirestoreFields(fields: Record<string, Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(fields).map(([k, v]) => [k, fromFirestoreValue(v)]))
}

/**
 * Đọc thẳng mọi bản ghi trong subcollection `collection` của Nhóm trên server (Firestore emulator),
 * bỏ qua Security Rules. Dùng để kiểm tra dữ liệu app ghi đã thực sự lên server.
 */
export async function listRecords(groupId: string, collection: string): Promise<StoredRecord[]> {
  const response = await call(
    `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/groups/${groupId}/${collection}?pageSize=300`,
    { headers: OWNER },
  )
  const { documents = [] } = (await response.json()) as { documents?: { name: string; fields?: Record<string, Record<string, unknown>> }[] }
  return documents.map((doc) => ({ id: doc.name.split('/').pop()!, fields: fromFirestoreFields(doc.fields ?? {}) }))
}

/** Đọc thẳng tài liệu Nhóm trên server (Firestore emulator), bỏ qua Security Rules. */
export async function readGroup(groupId: string): Promise<Record<string, unknown>> {
  const response = await call(`${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents/groups/${groupId}`, {
    headers: OWNER,
  })
  const { fields = {} } = (await response.json()) as { fields?: Record<string, Record<string, unknown>> }
  return fromFirestoreFields(fields)
}

const DOCUMENTS = `${FIRESTORE_EMULATOR}/v1/projects/${PROJECT_ID}/databases/(default)/documents`

/** Ghi thẳng một tài liệu (đường dẫn tính từ gốc `documents`), bỏ qua Security Rules; `createdAt` là bây giờ. */
async function seedDocument(collectionPath: string, fields: Record<string, unknown>, id?: string): Promise<string> {
  const base = `${DOCUMENTS}/${collectionPath}`
  const response = await call(id ? `${base}?documentId=${encodeURIComponent(id)}` : base, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...OWNER },
    body: JSON.stringify({ fields: { ...toFirestoreFields(fields), createdAt: { timestampValue: new Date().toISOString() } } }),
  })
  const { name: path } = (await response.json()) as { name: string }
  return path.split('/').pop()!
}

/** Một Lời mời (issue #64) như app ghi: `kind` link kèm Người chơi, join thì không. */
export interface SeedInvitation {
  groupId: string
  groupName: string
  inviterId: string
  inviterName: string
  email: string
  kind: 'link' | 'join'
  playerId?: string
  playerName?: string
  playerNames?: string[]
  status?: 'pending' | 'accepted' | 'declined' | 'cancelled' | 'unlinked' | 'removed'
  respondedAt?: Date
  responderId?: string
  responderName?: string
}

/** Tạo thẳng một Lời mời (mặc định đang chờ); trả về id. */
export function seedInvitation(input: SeedInvitation): Promise<string> {
  return seedDocument('invitations', { ...input, status: input.status ?? 'pending' })
}

/**
 * Cho Tài khoản `uid` (email `email`) vào Nhóm làm Người xem Liên kết với Người chơi `playerId`, như vừa đồng ý một
 * Lời mời Liên kết: Lời mời `accepted`, `roles.<uid>`, `accounts/<uid>`, `accountId` của Người chơi.
 */
export async function seedViewer(
  group: { id: string; name: string; ownerId: string },
  viewer: { uid: string; email: string },
  player: { id: string; name: string },
): Promise<void> {
  const invitationId = await seedInvitation({
    groupId: group.id,
    groupName: group.name,
    inviterId: group.ownerId,
    inviterName: 'Thủ quỹ',
    email: viewer.email,
    kind: 'link',
    playerId: player.id,
    playerName: player.name,
    status: 'accepted',
    respondedAt: new Date(),
    responderId: viewer.uid,
    responderName: player.name,
  })
  await call(`${DOCUMENTS}/groups/${group.id}?updateMask.fieldPaths=${encodeURIComponent(`roles.\`${viewer.uid}\``)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...OWNER },
    body: JSON.stringify({ fields: { roles: { mapValue: { fields: { [viewer.uid]: { stringValue: 'viewer' } } } } } }),
  })
  await call(`${DOCUMENTS}/groups/${group.id}/players/${player.id}?updateMask.fieldPaths=accountId`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...OWNER },
    body: JSON.stringify({ fields: { accountId: { stringValue: viewer.uid } } }),
  })
  await call(`${DOCUMENTS}/groups/${group.id}/accounts?documentId=${viewer.uid}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...OWNER },
    body: JSON.stringify({
      fields: {
        email: { stringValue: viewer.email },
        playerId: { stringValue: player.id },
        invitationId: { stringValue: invitationId },
        joinedAt: { timestampValue: new Date().toISOString() },
      },
    }),
  })
}

/** Đọc thẳng các Lời mời gửi tới `email` trên server, bỏ qua Security Rules. */
export async function listInvitations(email: string): Promise<StoredRecord[]> {
  const response = await call(`${DOCUMENTS}/invitations?pageSize=300`, { headers: OWNER })
  const { documents = [] } = (await response.json()) as { documents?: { name: string; fields?: Record<string, Record<string, unknown>> }[] }
  return documents
    .map((doc) => ({ id: doc.name.split('/').pop()!, fields: fromFirestoreFields(doc.fields ?? {}) }))
    .filter((record) => record.fields.email === email)
}
