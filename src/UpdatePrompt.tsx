import { useRegisterSW } from 'virtual:pwa-register/react'

export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()

  if (!needRefresh) return null

  return (
    <div className="update-prompt" role="status">
      <span>Có phiên bản mới của app.</span>
      <button type="button" onClick={() => updateServiceWorker(true)}>
        Cập nhật
      </button>
      <button type="button" className="ghost" onClick={() => setNeedRefresh(false)}>
        Để sau
      </button>
    </div>
  )
}
