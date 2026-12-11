import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { ToastContext, type ShowToast } from './toastContext'

const DURATION_MS = 2200

/** Hiện thông báo ngắn ở đầu màn hình; mọi màn hình dùng qua `useToast()`. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<{ text: string; key: number } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  const show = useCallback<ShowToast>((text) => {
    clearTimeout(timer.current)
    setMessage({ text, key: Date.now() })
    timer.current = setTimeout(() => setMessage(null), DURATION_MS)
  }, [])

  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" role="status">
        {message && (
          <div key={message.key} className="toast">
            {message.text}
          </div>
        )}
      </div>
    </ToastContext.Provider>
  )
}
