import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Env } from '../src/env'
import { AuthError, GOOGLE_JWKS_URL, resetKeyCache, verifyIdToken } from '../src/idToken'
import { FakeGoogle, PROJECT, foreignToken, unsignedToken } from './fakeGoogle'

const env: Env = { FIREBASE_PROJECT_ID: PROJECT, APP_ORIGIN: 'https://fwb-console.web.app' }
let google: FakeGoogle

beforeEach(async () => {
  resetKeyCache()
  google = await FakeGoogle.create()
})
afterEach(() => vi.unstubAllGlobals())

describe('Xác thực Firebase ID token', () => {
  it('token đúng chữ ký, đúng project, còn hạn: trả về uid', async () => {
    await expect(verifyIdToken(await google.idToken('chu', { email: 'chu@gmail.com' }), env)).resolves.toEqual({ uid: 'chu', email: 'chu@gmail.com' })
  })

  it('giữ bộ khoá của Google trong bộ nhớ, không tải lại mỗi lần', async () => {
    await verifyIdToken(await google.idToken('a'), env)
    await verifyIdToken(await google.idToken('b'), env)
    expect(google.calls.filter((call) => call.endsWith(GOOGLE_JWKS_URL))).toHaveLength(1)
  })

  it('từ chối token ký bằng khoá khác, token giả, token không ký', async () => {
    await expect(verifyIdToken(await foreignToken('chu'), env)).rejects.toThrow(AuthError)
    await expect(verifyIdToken('khong-phai-jwt', env)).rejects.toThrow(AuthError)
    await expect(verifyIdToken(unsignedToken('chu'), env)).rejects.toThrow(AuthError)
  })

  it('từ chối khoá lạ (kid không có trong bộ khoá)', async () => {
    await expect(verifyIdToken(await google.idToken('chu', {}, 'khoa-la'), env)).rejects.toThrow('khoá lạ')
  })

  it('từ chối sai aud, sai iss, hết hạn, phát ở tương lai, thiếu uid', async () => {
    const now = Math.floor(Date.now() / 1000)
    const bad = [
      { aud: 'project-khac' },
      { iss: 'https://securetoken.google.com/project-khac' },
      { exp: now - 1 },
      { iat: now + 3600 },
      { auth_time: now + 3600 },
      { sub: '' },
    ]
    for (const patch of bad) {
      await expect(verifyIdToken(await google.idToken('chu', patch), env), JSON.stringify(patch)).rejects.toThrow(AuthError)
    }
  })

  it('token không ký của Auth emulator chỉ được nhận khi project là demo-* và có Firestore emulator', async () => {
    const demo: Env = { FIREBASE_PROJECT_ID: 'demo-fwb', APP_ORIGIN: '', FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' }
    const token = unsignedToken('chu').replace(/^[^.]+\.[^.]+/, (part) => {
      const [header, payload] = part.split('.')
      const body = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
      const patched = { ...body, aud: 'demo-fwb', iss: 'https://securetoken.google.com/demo-fwb' }
      return `${header}.${btoa(JSON.stringify(patched)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')}`
    })
    await expect(verifyIdToken(token, demo)).resolves.toEqual({ uid: 'chu' })
    // Project thật: biến emulator không có tác dụng.
    await expect(verifyIdToken(unsignedToken('chu'), { ...env, FIRESTORE_EMULATOR_HOST: '127.0.0.1:8080' })).rejects.toThrow(AuthError)
  })
})
