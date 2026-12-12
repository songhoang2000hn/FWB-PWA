// Access token OAuth của service account để gọi Firestore REST và FCM HTTP v1: ký JWT RS256 bằng WebCrypto rồi đổi
// lấy access token (https://developers.google.com/identity/protocols/oauth2/service-account#httprest).
import { usingEmulator, type Env } from './env'
import { importRs256PrivateKey, signRs256 } from './jwt'

const SCOPES = ['https://www.googleapis.com/auth/datastore', 'https://www.googleapis.com/auth/firebase.messaging'].join(' ')
const DEFAULT_TOKEN_URI = 'https://oauth2.googleapis.com/token'

interface ServiceAccount {
  client_email: string
  private_key: string
  private_key_id?: string
  token_uri?: string
}

let tokenCache: { token: string; expiresAt: number } | null = null

/** Xoá access token đang giữ (chỉ dùng trong test). */
export function resetTokenCache(): void {
  tokenCache = null
}

function serviceAccount(env: Env): ServiceAccount {
  if (!env.SERVICE_ACCOUNT_JSON) throw new Error('Chưa đặt secret SERVICE_ACCOUNT_JSON.')
  const parsed = JSON.parse(env.SERVICE_ACCOUNT_JSON) as Partial<ServiceAccount>
  if (typeof parsed.client_email !== 'string' || typeof parsed.private_key !== 'string') {
    throw new Error('SERVICE_ACCOUNT_JSON thiếu client_email hoặc private_key.')
  }
  return parsed as ServiceAccount
}

/** Access token (giữ trong bộ nhớ tới gần lúc hết hạn). Với emulator thì là `owner` (bỏ qua Security Rules). */
export async function accessToken(env: Env, nowMs = Date.now()): Promise<string> {
  if (usingEmulator(env)) return 'owner'
  if (tokenCache && tokenCache.expiresAt > nowMs) return tokenCache.token
  const account = serviceAccount(env)
  const tokenUri = account.token_uri ?? DEFAULT_TOKEN_URI
  const now = Math.floor(nowMs / 1000)
  const assertion = await signRs256(
    { iss: account.client_email, scope: SCOPES, aud: tokenUri, iat: now, exp: now + 3600 },
    await importRs256PrivateKey(account.private_key),
    account.private_key_id,
  )
  const response = await fetch(tokenUri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }),
  })
  if (!response.ok) throw new Error(`Không lấy được access token của service account (${response.status}).`)
  const body = (await response.json()) as { access_token: string; expires_in?: number }
  tokenCache = { token: body.access_token, expiresAt: nowMs + ((body.expires_in ?? 3600) - 60) * 1000 }
  return body.access_token
}
