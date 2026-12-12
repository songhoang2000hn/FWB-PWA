// Xác thực Firebase ID token (người gọi Worker): chữ ký theo khoá công khai của Google (securetoken), `aud` và
// `iss` đúng project, chưa hết hạn. Theo https://firebase.google.com/docs/auth/admin/verify-id-tokens.
import { usingEmulator, type Env } from './env'
import { decodeJwt, importRs256PublicKey, verifyRs256 } from './jwt'

export const GOOGLE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'

/** Lệch giờ chấp nhận được giữa máy Google và Worker (giây). */
const CLOCK_SKEW = 300
/** Không tải lại bộ khoá vì gặp `kid` lạ quá một lần trong khoảng này (mili giây), để không bị lợi dụng gọi Google liên tục. */
const REFETCH_GAP = 5 * 60_000

export class AuthError extends Error {}

export interface VerifiedToken {
  uid: string
  email?: string
}

let keyCache: { keys: Map<string, CryptoKey>; expiresAt: number; fetchedAt: number } | null = null

/** Xoá bộ nhớ đệm khoá (chỉ dùng trong test). */
export function resetKeyCache(): void {
  keyCache = null
}

/** Bộ khoá công khai của Google, giữ trong bộ nhớ theo `Cache-Control: max-age`. */
async function publicKeys(nowMs: number, force: boolean): Promise<Map<string, CryptoKey>> {
  if (keyCache && keyCache.expiresAt > nowMs && !(force && nowMs - keyCache.fetchedAt > REFETCH_GAP)) return keyCache.keys
  const response = await fetch(GOOGLE_JWKS_URL)
  if (!response.ok) throw new Error(`Không tải được khoá công khai của Google (${response.status}).`)
  const body = (await response.json()) as { keys?: (JsonWebKey & { kid?: string })[] }
  const keys = new Map<string, CryptoKey>()
  for (const jwk of body.keys ?? []) {
    if (jwk.kid) keys.set(jwk.kid, await importRs256PublicKey(jwk))
  }
  const maxAge = Number(/max-age=(\d+)/.exec(response.headers.get('cache-control') ?? '')?.[1] ?? 3600)
  keyCache = { keys, expiresAt: nowMs + maxAge * 1000, fetchedAt: nowMs }
  return keys
}

/** Kiểm ID token; sai thì ném `AuthError`. `nowMs` để test. */
export async function verifyIdToken(token: string, env: Env, nowMs = Date.now()): Promise<VerifiedToken> {
  const jwt = decodeJwt(token)
  if (!jwt) throw new AuthError('ID token sai định dạng.')
  const { header, payload } = jwt

  if (usingEmulator(env)) {
    // Auth emulator phát token không ký (alg "none"); chỉ chấp nhận khi project là demo-*.
  } else {
    if (header.alg !== 'RS256' || typeof header.kid !== 'string') throw new AuthError('ID token không ký bằng RS256.')
    let keys = await publicKeys(nowMs, false)
    if (!keys.has(header.kid)) keys = await publicKeys(nowMs, true)
    const key = keys.get(header.kid)
    if (!key) throw new AuthError('ID token ký bằng khoá lạ.')
    if (!(await verifyRs256(key, jwt))) throw new AuthError('Chữ ký ID token không đúng.')
  }

  const project = env.FIREBASE_PROJECT_ID
  const now = Math.floor(nowMs / 1000)
  if (payload.aud !== project) throw new AuthError('ID token không dành cho project này.')
  if (payload.iss !== `https://securetoken.google.com/${project}`) throw new AuthError('ID token sai nơi phát.')
  if (typeof payload.exp !== 'number' || payload.exp <= now) throw new AuthError('ID token đã hết hạn.')
  if (typeof payload.iat !== 'number' || payload.iat > now + CLOCK_SKEW) throw new AuthError('ID token phát ở tương lai.')
  if (typeof payload.auth_time === 'number' && payload.auth_time > now + CLOCK_SKEW) throw new AuthError('ID token đăng nhập ở tương lai.')
  const sub = payload.sub
  if (typeof sub !== 'string' || sub.length === 0 || sub.length > 128) throw new AuthError('ID token thiếu uid.')
  return { uid: sub, ...(typeof payload.email === 'string' ? { email: payload.email } : {}) }
}
