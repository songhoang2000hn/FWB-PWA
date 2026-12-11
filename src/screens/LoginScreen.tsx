import { useState } from 'react'
import { dataLayer } from '../data'
import { Button } from '../ui'

/** Lỗi đăng nhập do Thủ quỹ tự đóng popup: không cần báo. */
const SILENT_ERRORS = ['auth/popup-closed-by-user', 'auth/cancelled-popup-request', 'auth/user-cancelled']

function signInErrorMessage(error: unknown): string | null {
  const code = (error as { code?: string } | null)?.code ?? ''
  if (SILENT_ERRORS.includes(code)) return null
  if (code === 'auth/popup-blocked') return 'Trình duyệt đã chặn cửa sổ đăng nhập. Cho phép popup rồi thử lại.'
  if (code === 'auth/network-request-failed') return 'Không có mạng. Kết nối mạng rồi thử lại.'
  return 'Không đăng nhập được. Thử lại sau.'
}

/** Màn hình Đăng nhập bằng Google. */
export function LoginScreen() {
  const [signingIn, setSigningIn] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function signIn() {
    setSigningIn(true)
    setError(null)
    try {
      await dataLayer.signInWithGoogle()
    } catch (caught) {
      setError(signInErrorMessage(caught))
      setSigningIn(false)
    }
  }

  return (
    <main className="login">
      <div className="middle">
        <span className="mark">
          <img src="/favicon.svg" alt="" width={108} height={108} />
        </span>
        <h1>FWB</h1>
        <p className="tagline">Sổ quỹ cho nhóm cầu lông: phí tháng, tiền sân, kho cầu và công nợ, gọn trong một chỗ.</p>
      </div>
      <div className="bottom">
        {error && (
          <p className="error-text" role="alert">
            {error}
          </p>
        )}
        <Button variant="primary" className="google" full busy={signingIn} onClick={signIn}>
          {!signingIn && (
            <span className="google-mark" aria-hidden="true">
              G
            </span>
          )}
          {signingIn ? 'Đang đăng nhập…' : 'Đăng nhập bằng Google'}
        </Button>
        <p className="note" style={{ textAlign: 'center' }}>
          Chỉ Thủ quỹ cần đăng nhập. Dữ liệu từng Nhóm chỉ tài khoản của bạn xem và sửa được.
        </p>
      </div>
    </main>
  )
}

/** Màn hình chờ khi chưa biết trạng thái (đang đọc phiên đăng nhập, đang tải danh sách Nhóm). */
export function SplashScreen() {
  return (
    <main className="center full-height" aria-busy="true">
      <span className="logo">
        <img src="/favicon.svg" alt="" width={32} height={32} />
      </span>
      <span className="spinner" role="status" aria-label="Đang tải" />
    </main>
  )
}
