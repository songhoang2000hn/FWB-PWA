import { useRegisterSW } from 'virtual:pwa-register/react'
import { Button } from './Button'

/** Báo có phiên bản app mới (service worker mới đang chờ) và cho Thủ quỹ chọn lúc cập nhật. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div className="update-prompt" role="status">
      <span>Có phiên bản mới của app.</span>
      <Button size="sm" className="ghost" onClick={() => setNeedRefresh(false)}>
        Để sau
      </Button>
      <Button size="sm" onClick={() => updateServiceWorker(true)}>
        Cập nhật
      </Button>
    </div>
  )
}
