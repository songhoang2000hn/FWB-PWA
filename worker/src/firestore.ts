// Firestore REST (https://firebase.google.com/docs/firestore/use-rest-api) bằng access token của service account.
// Service account bỏ qua Security Rules, nên Worker tự kiểm người gọi trước khi đọc hay ghi gì cho họ.
import { usingEmulator, type Env } from './env'

/** Giá trị đã giải mã từ dạng `{ stringValue }`, `{ timestampValue }`... (timestamp thành mili giây). */
export type FieldValue = string | number | boolean | null | FieldValue[] | { [key: string]: FieldValue }

export interface FirestoreDoc {
  /** Id tài liệu (đoạn cuối của đường dẫn). */
  id: string
  /** Tên đầy đủ `projects/.../documents/...`. */
  name: string
  fields: Record<string, FieldValue>
  /** Dùng làm điều kiện ghi (`currentDocument.updateTime`). */
  updateTime: string
}

interface RestValue {
  stringValue?: string
  integerValue?: string
  doubleValue?: number
  booleanValue?: boolean
  timestampValue?: string
  nullValue?: null
  mapValue?: { fields?: Record<string, RestValue> }
  arrayValue?: { values?: RestValue[] }
  referenceValue?: string
}

interface RestDoc {
  name: string
  fields?: Record<string, RestValue>
  updateTime: string
}

export class FirestoreError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

function decodeValue(value: RestValue): FieldValue {
  if (value.stringValue !== undefined) return value.stringValue
  if (value.integerValue !== undefined) return Number(value.integerValue)
  if (value.doubleValue !== undefined) return value.doubleValue
  if (value.booleanValue !== undefined) return value.booleanValue
  if (value.timestampValue !== undefined) return Date.parse(value.timestampValue)
  if (value.referenceValue !== undefined) return value.referenceValue
  if (value.mapValue !== undefined) return decodeFields(value.mapValue.fields)
  if (value.arrayValue !== undefined) return (value.arrayValue.values ?? []).map(decodeValue)
  return null
}

function decodeFields(fields: Record<string, RestValue> | undefined): Record<string, FieldValue> {
  return Object.fromEntries(Object.entries(fields ?? {}).map(([key, value]) => [key, decodeValue(value)]))
}

function decodeDoc(doc: RestDoc): FirestoreDoc {
  return { id: doc.name.slice(doc.name.lastIndexOf('/') + 1), name: doc.name, fields: decodeFields(doc.fields), updateTime: doc.updateTime }
}

/** Đường dẫn tài liệu, mỗi đoạn được mã hoá (token FCM có dấu `:`, REST hiểu nhầm thành tên phương thức). */
function docPath(segments: readonly string[]): string {
  return segments.map(encodeURIComponent).join('/')
}

export interface Firestore {
  get(...path: string[]): Promise<FirestoreDoc | null>
  /** Tài liệu trong `collection` có `field == value` (chuỗi). */
  whereEqual(collection: string, field: string, value: string): Promise<FirestoreDoc[]>
  /** Mọi tài liệu của một subcollection, ví dụ `list('users', uid, 'devices')`. */
  list(...path: string[]): Promise<FirestoreDoc[]>
  /**
   * Ghi một trường chuỗi (`null` là xoá trường). Có `updateTime` thì chỉ ghi khi tài liệu chưa đổi từ lúc đọc;
   * đã đổi thì trả về `false`.
   */
  setString(path: readonly string[], field: string, value: string | null, updateTime?: string): Promise<boolean>
  delete(...path: string[]): Promise<void>
}

/** Firestore REST của project trong `env`, gọi bằng `token` (access token của service account). */
export function createFirestore(env: Env, token: string): Firestore {
  const host = usingEmulator(env) ? `http://${env.FIRESTORE_EMULATOR_HOST}` : 'https://firestore.googleapis.com'
  const root = `projects/${env.FIREBASE_PROJECT_ID}/databases/(default)/documents`
  const base = `${host}/v1/${root}`
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' }

  async function call(url: string, init: RequestInit = {}): Promise<Response> {
    return fetch(url, { ...init, headers })
  }

  async function fail(response: Response, what: string): Promise<never> {
    const text = await response.text().catch(() => '')
    throw new FirestoreError(response.status, `Firestore ${what}: ${response.status} ${text.slice(0, 300)}`)
  }

  return {
    async get(...path) {
      const response = await call(`${base}/${docPath(path)}`)
      if (response.status === 404) return null
      if (!response.ok) return fail(response, 'đọc')
      return decodeDoc((await response.json()) as RestDoc)
    },
    async whereEqual(collection, field, value) {
      const response = await call(`${base}:runQuery`, {
        method: 'POST',
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: collection }],
            where: { fieldFilter: { field: { fieldPath: field }, op: 'EQUAL', value: { stringValue: value } } },
          },
        }),
      })
      if (!response.ok) return fail(response, 'truy vấn')
      const rows = (await response.json()) as { document?: RestDoc }[]
      return rows.flatMap((row) => (row.document ? [decodeDoc(row.document)] : []))
    },
    async list(...path) {
      const docs: FirestoreDoc[] = []
      let pageToken = ''
      do {
        const query = new URLSearchParams({ pageSize: '300', ...(pageToken ? { pageToken } : {}) })
        const response = await call(`${base}/${docPath(path)}?${query}`)
        if (!response.ok) return fail(response, 'liệt kê')
        const body = (await response.json()) as { documents?: RestDoc[]; nextPageToken?: string }
        docs.push(...(body.documents ?? []).map(decodeDoc))
        pageToken = body.nextPageToken ?? ''
      } while (pageToken)
      return docs
    },
    async setString(path, field, value, updateTime) {
      // Dùng `:commit` thay vì PATCH có `currentDocument.updateTime` trên URL: Firestore emulator bỏ qua điều kiện
      // đặt trên URL (luôn báo FAILED_PRECONDITION), còn `:commit` thì chạy giống nhau ở emulator và server thật.
      const write = {
        update: { name: `${root}/${path.join('/')}`, fields: value === null ? {} : { [field]: { stringValue: value } } },
        updateMask: { fieldPaths: [field] },
        ...(updateTime ? { currentDocument: { updateTime } } : {}),
      }
      const response = await call(`${base}:commit`, { method: 'POST', body: JSON.stringify({ writes: [write] }) })
      // Điều kiện ghi không đúng (tài liệu vừa đổi): FAILED_PRECONDITION, HTTP 400 hoặc 409 tuỳ nơi.
      if (updateTime && (response.status === 400 || response.status === 409)) {
        const text = await response.text()
        if (text.includes('FAILED_PRECONDITION')) return false
        throw new FirestoreError(response.status, `Firestore ghi: ${response.status} ${text.slice(0, 300)}`)
      }
      if (!response.ok) return fail(response, 'ghi')
      return true
    },
    async delete(...path) {
      const response = await call(`${base}/${docPath(path)}`, { method: 'DELETE' })
      if (!response.ok && response.status !== 404) return fail(response, 'xoá')
    },
  }
}
