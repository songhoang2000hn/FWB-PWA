// JWT tối thiểu bằng WebCrypto (Workers không chạy được firebase-admin): giải mã, kiểm chữ ký và ký RS256.

const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' } as const

export function base64UrlEncode(bytes: Uint8Array | string): string {
  const data = typeof bytes === 'string' ? new TextEncoder().encode(bytes) : bytes
  let binary = ''
  for (const byte of data) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export function base64UrlDecode(text: string): Uint8Array<ArrayBuffer> {
  const base64 = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (text.length % 4)) % 4)
  const binary = atob(base64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return bytes
}

export interface DecodedJwt {
  header: Record<string, unknown>
  payload: Record<string, unknown>
  /** Phần được ký: `header.payload`. */
  signed: Uint8Array<ArrayBuffer>
  signature: Uint8Array<ArrayBuffer>
}

/** Tách và giải mã JWT; sai định dạng thì `null`. Không kiểm chữ ký. */
export function decodeJwt(token: string): DecodedJwt | null {
  const parts = token.split('.')
  if (parts.length !== 3) return null
  try {
    const header = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[0])))
    const payload = JSON.parse(new TextDecoder().decode(base64UrlDecode(parts[1])))
    if (!isObject(header) || !isObject(payload)) return null
    return { header, payload, signed: new TextEncoder().encode(`${parts[0]}.${parts[1]}`), signature: base64UrlDecode(parts[2]) }
  } catch {
    return null
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Nhập khoá công khai RS256 dạng JWK (khoá của Google ký ID token). */
export function importRs256PublicKey(jwk: JsonWebKey): Promise<CryptoKey> {
  return crypto.subtle.importKey('jwk', jwk, RS256, false, ['verify'])
}

export function verifyRs256(key: CryptoKey, jwt: DecodedJwt): Promise<boolean> {
  return crypto.subtle.verify(RS256.name, key, jwt.signature, jwt.signed)
}

/** Nhập khoá bí mật PEM (PKCS#8, như `private_key` trong file khoá service account). */
export function importRs256PrivateKey(pem: string): Promise<CryptoKey> {
  const body = pem
    .replace(/-----BEGIN PRIVATE KEY-----/, '')
    .replace(/-----END PRIVATE KEY-----/, '')
    .replace(/\\n/g, '')
    .replace(/\s+/g, '')
  return crypto.subtle.importKey('pkcs8', base64UrlDecode(body.replace(/\+/g, '-').replace(/\//g, '_')), RS256, false, ['sign'])
}

/** Ký JWT RS256. */
export async function signRs256(payload: Record<string, unknown>, key: CryptoKey, kid?: string): Promise<string> {
  const header = { alg: 'RS256', typ: 'JWT', ...(kid ? { kid } : {}) }
  const unsigned = `${base64UrlEncode(JSON.stringify(header))}.${base64UrlEncode(JSON.stringify(payload))}`
  const signature = await crypto.subtle.sign(RS256.name, key, new TextEncoder().encode(unsigned))
  return `${unsigned}.${base64UrlEncode(new Uint8Array(signature))}`
}
