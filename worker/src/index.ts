// Cloudflare Worker gửi push Thông báo (ADR 0011). Một endpoint: `POST /notify`, body `{ invitationId }`,
// header `Authorization: Bearer <Firebase ID token>`. CORS chỉ cho các origin trong `APP_ORIGIN`.
import type { Env } from './env'
import { createFirestore } from './firestore'
import { accessToken } from './googleAuth'
import { AuthError, verifyIdToken } from './idToken'
import { notify } from './notify'

/** Id tài liệu Firestore do app tạo (20 ký tự chữ, số); chặn sớm chuỗi lạ. */
const INVITATION_ID = /^[A-Za-z0-9_-]{1,128}$/

function allowedOrigins(env: Env): string[] {
  return env.APP_ORIGIN.split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

function json(status: number, body: unknown, cors: Record<string, string>): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors } })
}

export async function handle(request: Request, env: Env): Promise<Response> {
  const origin = request.headers.get('origin')
  // Không có Origin (curl, test ở máy) thì không cần CORS; có Origin thì phải là app.
  if (origin !== null && !allowedOrigins(env).includes(origin)) {
    return json(403, { error: 'Origin không được phép.' }, {})
  }
  const cors: Record<string, string> = origin ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {}

  const { pathname } = new URL(request.url)
  if (pathname !== '/notify') return json(404, { error: 'Không có đường dẫn này.' }, cors)
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...cors,
        'access-control-allow-methods': 'POST',
        'access-control-allow-headers': 'authorization, content-type',
        'access-control-max-age': '86400',
      },
    })
  }
  if (request.method !== 'POST') return json(405, { error: 'Chỉ nhận POST.' }, cors)

  const bearer = /^Bearer (.+)$/.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!bearer) return json(401, { error: 'Thiếu ID token.' }, cors)
  let caller: string
  try {
    caller = (await verifyIdToken(bearer, env)).uid
  } catch (error) {
    if (error instanceof AuthError) return json(401, { error: error.message }, cors)
    throw error
  }

  const body = (await request.json().catch(() => null)) as { invitationId?: unknown } | null
  const invitationId = body?.invitationId
  if (typeof invitationId !== 'string' || !INVITATION_ID.test(invitationId)) return json(400, { error: 'Thiếu invitationId.' }, cors)

  const token = await accessToken(env)
  const result = await notify(env, createFirestore(env, token), token, invitationId, caller)
  return json(result.status, result.body, cors)
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      return await handle(request, env)
    } catch (error) {
      // Không trả chi tiết lỗi ra ngoài (có thể lộ cấu hình); xem bằng `wrangler tail`.
      console.error(error)
      const origin = request.headers.get('origin')
      return json(500, { error: 'Worker gặp lỗi.' }, origin && allowedOrigins(env).includes(origin) ? { 'access-control-allow-origin': origin, vary: 'Origin' } : {})
    }
  },
}
