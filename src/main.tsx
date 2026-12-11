import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/outfit/wght.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { applyThemePreference, installHistoryDepth, installScrollShadow, preventZoom, readThemePreference } from './ui'
import './ui/theme.css'

// Áp dụng giao diện sáng/tối đã chọn trước khi vẽ để không bị nháy màu.
applyThemePreference(readThemePreference())
installHistoryDepth()
installScrollShadow()
preventZoom()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
