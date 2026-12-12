// Kiểm tra file khoá service account cho Worker push (dùng trong scripts/setup-push.sh, issue #66).
// Đổi khoá lấy access token giống Worker, rồi thử: đọc Firestore và gửi thử FCM ở chế độ `validate_only` (không có
// push nào được gửi thật). Không in khoá ra màn hình. Cách chạy: node scripts/check-push-service-account.mjs <file.json>
import { readFileSync } from 'node:fs'

const RS256 = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }
const b64url = (data) => Buffer.from(data).toString('base64url')

function fail(message) {
  console.error(`✗ ${message}`)
  process.exit(1)
}

const file = process.argv[2]
if (!file) fail('Thiếu đường dẫn file khoá JSON.')
let account
try {
  account = JSON.parse(readFileSync(file, 'utf8'))
} catch {
  fail(`Không đọc được ${file} (không phải JSON).`)
}
if (account.type !== 'service_account' || !account.private_key || !account.client_email) fail('File không phải khoá service account.')
const project = account.project_id
console.log(`• Service account: ${account.client_email} (project ${project})`)

const pem = account.private_key.replace(/-----[A-Z ]+-----/g, '').replace(/\s+/g, '')
const key = await crypto.subtle.importKey('pkcs8', Buffer.from(pem, 'base64'), RS256, false, ['sign'])
const now = Math.floor(Date.now() / 1000)
const tokenUri = account.token_uri ?? 'https://oauth2.googleapis.com/token'
const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(
  JSON.stringify({
    iss: account.client_email,
    scope: 'https://www.googleapis.com/auth/datastore https://www.googleapis.com/auth/firebase.messaging',
    aud: tokenUri,
    iat: now,
    exp: now + 600,
  }),
)}`
const signature = await crypto.subtle.sign(RS256.name, key, new TextEncoder().encode(unsigned))
const tokenResponse = await fetch(tokenUri, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64url(signature)}` }),
})
if (!tokenResponse.ok) fail(`Google không nhận khoá (${tokenResponse.status}). Khoá có thể đã bị xoá; tạo khoá mới.`)
const { access_token: token } = await tokenResponse.json()
console.log('✓ Đổi khoá lấy access token được')

const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' }
let ok = true

const firestore = await fetch(`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents/invitations?pageSize=1`, { headers })
if (firestore.ok) console.log('✓ Đọc được Firestore')
else {
  ok = false
  console.error(`✗ Không đọc được Firestore (${firestore.status}). Kiểm tra vai trò "Cloud Datastore User" của service account.`)
}

const fcm = await fetch(`https://fcm.googleapis.com/v1/projects/${project}/messages:send`, {
  method: 'POST',
  headers,
  body: JSON.stringify({ validate_only: true, message: { topic: 'fwb-setup-check', data: { check: '1' } } }),
})
if (fcm.ok) console.log('✓ Gửi thử FCM được (validate_only, không có push nào được gửi)')
else {
  ok = false
  const text = await fcm.text()
  const hint = text.includes('SERVICE_DISABLED') || text.includes('has not been used')
    ? 'Firebase Cloud Messaging API (V1) chưa bật.'
    : 'Kiểm tra vai trò "Firebase Cloud Messaging API Admin" của service account.'
  console.error(`✗ Chưa gửi được FCM (${fcm.status}). ${hint}`)
}

process.exit(ok ? 0 : 1)
