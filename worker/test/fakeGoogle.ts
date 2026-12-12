// Giả các dịch vụ Google mà Worker gọi (mock `fetch`): khoá công khai securetoken, đổi access token, Firestore
// REST (đủ cho Worker: đọc, truy vấn bằng, liệt kê, ghi một trường có điều kiện, xoá) và FCM HTTP v1.
import { vi } from 'vitest'
import { GOOGLE_JWKS_URL } from '../src/idToken'
import { base64UrlEncode, decodeJwt, signRs256, verifyRs256 } from '../src/jwt'

export const PROJECT = 'fwb-console'
const FIRESTORE = `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`
const FCM = `https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`
const TOKEN_URI = 'https://oauth2.googleapis.com/token'

type Value = string | number | null | undefined

/** Một cặp khoá RS256 sinh trong test. */
async function keyPair() {
  return (await crypto.subtle.generateKey(
    { name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' },
    true,
    ['sign', 'verify'],
  )) as CryptoKeyPair
}

function toPem(pkcs8: ArrayBuffer): string {
  const base64 = btoa(String.fromCharCode(...new Uint8Array(pkcs8)))
  return `-----BEGIN PRIVATE KEY-----\n${base64.match(/.{1,64}/g)!.join('\n')}\n-----END PRIVATE KEY-----\n`
}

function toRest(value: Value): Record<string, unknown> {
  if (value === null || value === undefined) return { nullValue: null }
  if (typeof value === 'number') return { timestampValue: new Date(value).toISOString() }
  return { stringValue: value }
}

export interface SentPush {
  token: string
  data: Record<string, string>
}

export class FakeGoogle {
  /** Tài liệu theo đường dẫn `invitations/a`; số là timestamp (mili giây). */
  docs = new Map<string, { fields: Record<string, Value>; updateTime: string }>()
  sent: SentPush[] = []
  /** Token FCM đã hết hạn: FCM trả 404 UNREGISTERED. */
  unregistered = new Set<string>()
  /** Token FCM gặp lỗi tạm thời (500). */
  failing = new Set<string>()
  calls: string[] = []
  private version = 0
  idKey!: CryptoKeyPair
  serviceAccountJson!: string
  private serviceAccountPublic!: CryptoKey

  static async create(): Promise<FakeGoogle> {
    const google = new FakeGoogle()
    google.idKey = await keyPair()
    const sa = await keyPair()
    google.serviceAccountPublic = sa.publicKey
    google.serviceAccountJson = JSON.stringify({
      type: 'service_account',
      client_email: 'push@fwb-console.iam.gserviceaccount.com',
      private_key_id: 'sa-key',
      private_key: toPem(await crypto.subtle.exportKey('pkcs8', sa.privateKey)),
      token_uri: TOKEN_URI,
    })
    vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => google.fetch(new Request(input, init)))
    return google
  }

  set(path: string, fields: Record<string, Value>): void {
    this.docs.set(path, { fields, updateTime: this.nextTime() })
  }

  field(path: string, name: string): Value {
    return this.docs.get(path)?.fields[name]
  }

  private nextTime(): string {
    return new Date(Date.UTC(2026, 11, 12, 0, 0, 0, ++this.version)).toISOString()
  }

  /** ID token Firebase ký bằng khoá "Google" của test; `patch` để làm hỏng từng trường. */
  async idToken(uid: string, patch: Record<string, unknown> = {}, kid = 'google-1'): Promise<string> {
    const now = Math.floor(Date.now() / 1000)
    return signRs256(
      { iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, iat: now - 10, auth_time: now - 10, exp: now + 3600, ...patch },
      this.idKey.privateKey,
      kid,
    )
  }

  private restDoc(path: string) {
    const doc = this.docs.get(path)!
    const fields = Object.fromEntries(Object.entries(doc.fields).filter(([, v]) => v !== undefined).map(([k, v]) => [k, toRest(v)]))
    return { name: `projects/${PROJECT}/databases/(default)/documents/${path}`, fields, updateTime: doc.updateTime }
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const plain = decodeURIComponent(`${url.origin}${url.pathname}`)
    this.calls.push(`${request.method} ${plain}`)
    const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
      new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

    if (plain === GOOGLE_JWKS_URL) {
      const jwk = await crypto.subtle.exportKey('jwk', this.idKey.publicKey)
      return json({ keys: [{ ...jwk, kid: 'google-1', alg: 'RS256', use: 'sig' }] }, 200, { 'cache-control': 'public, max-age=19000' })
    }

    if (plain === TOKEN_URI) {
      const form = new URLSearchParams(await request.text())
      const jwt = decodeJwt(form.get('assertion') ?? '')
      const ok = jwt && (await verifyRs256(this.serviceAccountPublic, jwt)) && jwt.payload.aud === TOKEN_URI
      if (!ok || form.get('grant_type') !== 'urn:ietf:params:oauth:grant-type:jwt-bearer') return json({ error: 'invalid_grant' }, 400)
      return json({ access_token: 'access-token', expires_in: 3600 })
    }

    if (request.headers.get('authorization') !== 'Bearer access-token') return json({ error: 'unauthenticated' }, 401)

    if (plain === FCM) {
      const { message } = (await request.json()) as { message: SentPush }
      if (this.unregistered.has(message.token)) {
        return json({ error: { code: 404, status: 'NOT_FOUND', details: [{ '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError', errorCode: 'UNREGISTERED' }] } }, 404)
      }
      if (this.failing.has(message.token)) return json({ error: { code: 500, status: 'INTERNAL' } }, 500)
      this.sent.push({ token: message.token, data: message.data })
      return json({ name: `projects/${PROJECT}/messages/1` })
    }

    if (plain === `${FIRESTORE}:commit`) {
      const { writes } = (await request.json()) as {
        writes: {
          update: { name: string; fields: Record<string, { stringValue: string }> }
          updateMask: { fieldPaths: string[] }
          currentDocument?: { updateTime: string }
        }[]
      }
      const [write] = writes
      const path = write.update.name.slice(`projects/${PROJECT}/databases/(default)/documents/`.length)
      const doc = this.docs.get(path)
      if (write.currentDocument && doc?.updateTime !== write.currentDocument.updateTime) {
        return json({ error: { code: 400, status: 'FAILED_PRECONDITION' } }, 400)
      }
      const [field] = write.updateMask.fieldPaths
      this.docs.set(path, { fields: { ...doc?.fields, [field]: write.update.fields[field]?.stringValue }, updateTime: this.nextTime() })
      return json({ writeResults: [{}] })
    }

    if (plain === `${FIRESTORE}:runQuery`) {
      const { structuredQuery } = (await request.json()) as {
        structuredQuery: { from: { collectionId: string }[]; where: { fieldFilter: { field: { fieldPath: string }; value: { stringValue: string } } } }
      }
      const collection = structuredQuery.from[0].collectionId
      const { field, value } = structuredQuery.where.fieldFilter
      const rows = [...this.docs.keys()]
        .filter((path) => path.split('/').length === 2 && path.startsWith(`${collection}/`))
        .filter((path) => this.docs.get(path)!.fields[field.fieldPath] === value.stringValue)
        .map((path) => ({ document: this.restDoc(path), readTime: 'now' }))
      return json(rows.length ? rows : [{ readTime: 'now' }])
    }

    if (plain.startsWith(`${FIRESTORE}/`)) {
      const path = plain.slice(FIRESTORE.length + 1)
      const depth = path.split('/').length
      if (request.method === 'GET' && depth % 2 === 1) {
        const documents = [...this.docs.keys()].filter((p) => p.startsWith(`${path}/`) && p.split('/').length === depth + 1).map((p) => this.restDoc(p))
        return json(documents.length ? { documents } : {})
      }
      const doc = this.docs.get(path)
      if (request.method === 'GET') return doc ? json(this.restDoc(path)) : json({ error: { status: 'NOT_FOUND' } }, 404)
      if (request.method === 'DELETE') {
        this.docs.delete(path)
        return json({})
      }
    }
    return json({ error: `fake không hỗ trợ ${request.method} ${plain}` }, 500)
  }
}

/** Token sai định dạng chữ ký (dùng khoá khác) để thử 401. */
export async function foreignToken(uid: string): Promise<string> {
  const other = await keyPair()
  const now = Math.floor(Date.now() / 1000)
  return signRs256({ iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, iat: now, exp: now + 3600 }, other.privateKey, 'google-1')
}

/** Token không ký (như Auth emulator phát). */
export function unsignedToken(uid: string): string {
  const now = Math.floor(Date.now() / 1000)
  const payload = { iss: `https://securetoken.google.com/${PROJECT}`, aud: PROJECT, sub: uid, iat: now, exp: now + 3600 }
  return `${base64UrlEncode(JSON.stringify({ alg: 'none', typ: 'JWT' }))}.${base64UrlEncode(JSON.stringify(payload))}.`
}
