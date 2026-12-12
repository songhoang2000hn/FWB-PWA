import { Icon } from './Icon'
import { nameInitials } from './nameInitials'

/** Số màu nền của avatar chữ (lớp `.initials.tone-0` … `.tone-5` trong theme.css). */
const TONES = 6

function toneOf(seed: string): number {
  let hash = 0
  for (const char of seed) hash = (hash * 31 + char.codePointAt(0)!) | 0
  return Math.abs(hash) % TONES
}

/**
 * Avatar tròn chứa chữ ngắn: viết tắt tên Người chơi (`name`), hoặc chữ cho sẵn (`text`, ví dụ thứ `T6`).
 * Màu nền cố định theo `seed` (mặc định là tên/chữ). Chỉ để trang trí: tên đầy đủ luôn hiện bên cạnh.
 * `linked`: Người chơi đã Liên kết với một Tài khoản, có icon Liên kết nhỏ đè lên góc dưới bên phải
 * (icon này có nhãn "Đã Liên kết" cho trình đọc màn hình). `pending`: đang có Lời mời Liên kết chờ trả lời, icon
 * đồng hồ cát mờ ở cùng chỗ (nhãn "Đang mời Liên kết"; chỉ Thủ quỹ thấy).
 */
export function Initials({
  name,
  text,
  seed,
  tone,
  shape = 'circle',
  linked,
  pending,
}: {
  name?: string
  text?: string
  seed?: string
  tone?: 'weekday' | 'weekend'
  /** Tròn cho người, vuông bo góc cho ngày (thứ của Buổi chơi). */
  shape?: 'circle' | 'square'
  linked?: boolean
  pending?: boolean
}) {
  const label = text ?? nameInitials(name ?? '')
  const toneClass = tone ?? `tone-${toneOf(seed ?? name ?? label)}`
  const avatar = (
    <span className={`initials ${toneClass}${shape === 'square' ? ' square' : ''}`} aria-hidden="true">
      {label}
    </span>
  )
  if (!linked && !pending) return avatar
  return (
    <span className="avatar-linked">
      {avatar}
      {linked ? (
        <span className="link-mark" role="img" aria-label="Đã Liên kết">
          <Icon name="link" />
        </span>
      ) : (
        <span className="link-mark pending" role="img" aria-label="Đang mời Liên kết">
          <Icon name="hourglass" />
        </span>
      )}
    </span>
  )
}
