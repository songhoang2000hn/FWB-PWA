import { useState } from 'react'
import { useCurrentUser } from '../../app/authContext'
import { browserPushEnvironment, deviceSetupConfigured, enablePushOnThisDevice, pushCardState } from '../../push'
import { Button, Icon, useToast } from '../../ui'

/**
 * Thẻ "Bật thông báo trên máy này" ở đầu trang Thông báo (issue #66; prototype nhánh `prototype/account-linking`).
 * - Chưa bật: nút Bật; bấm thì xin quyền, lấy token FCM và lưu thiết bị.
 * - iPhone chưa Thêm vào Màn hình chính: hướng dẫn cài (iOS 16.4 trở lên).
 * - Đã bật, push đang tắt, trình duyệt không hỗ trợ: không hiện gì. Bị chặn: một dòng hướng dẫn bật lại.
 */
export function PushCard() {
  const user = useCurrentUser()
  const toast = useToast()
  const [environment, setEnvironment] = useState(() => browserPushEnvironment(deviceSetupConfigured))
  const [busy, setBusy] = useState(false)
  const state = pushCardState(environment)

  function enable() {
    setBusy(true)
    enablePushOnThisDevice(user.uid)
      .then((permission) => {
        if (permission === 'granted') toast('Đã bật thông báo trên máy này')
      })
      .catch(() => toast('Không bật được thông báo. Thử lại sau.'))
      .finally(() => {
        setBusy(false)
        setEnvironment(browserPushEnvironment(deviceSetupConfigured))
      })
  }

  switch (state) {
    case 'hidden':
      return null
    case 'blocked':
      return (
        <p className="note" data-testid="push-blocked">
          Thông báo đang bị chặn trên máy này. Muốn bật lại, cho phép thông báo trong cài đặt của trình duyệt (iPhone: Cài
          đặt → Thông báo → FWB).
        </p>
      )
    case 'iosInstall':
      return (
        <div className="card soft push-card" data-testid="push-card">
          <div className="push-card-row">
            <span className="link-mark-inline" aria-hidden="true">
              <Icon name="phone" />
            </span>
            <b className="grow">Nhận thông báo trên iPhone</b>
          </div>
          <p className="note">iPhone chỉ gửi thông báo cho app đã thêm vào Màn hình chính (iOS 16.4 trở lên):</p>
          <ol className="push-howto">
            <li>
              Bấm <Icon name="share" /> Chia sẻ ở thanh dưới Safari
            </li>
            <li>
              Chọn <Icon name="addSquare" /> Thêm vào Màn hình chính
            </li>
            <li>Mở app từ Màn hình chính, quay lại đây và bật thông báo</li>
          </ol>
        </div>
      )
    case 'off':
      return (
        <div className="card soft push-card" data-testid="push-card">
          <div className="push-card-row">
            <span className="link-mark-inline" aria-hidden="true">
              <Icon name="bell" />
            </span>
            <div className="grow">
              <b>Bật thông báo trên máy này</b>
              <small className="sub">Biết ngay khi có Lời mời hoặc khi người được mời trả lời, kể cả lúc không mở app.</small>
              <Button size="sm" variant="primary" busy={busy} onClick={enable}>
                Bật
              </Button>
            </div>
          </div>
        </div>
      )
  }
}
