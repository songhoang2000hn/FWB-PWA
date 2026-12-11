import { useId, useState } from 'react'
import { PLAY_TIME_MINUTES, clockTime, type ClockTime, type PlayTime } from '../domain'
import { Button } from './Button'
import { Icon } from './Icon'
import { Sheet } from './Sheet'

export interface PlayTimeFieldProps {
  label: string
  value: PlayTime
  onChange: (value: PlayTime) => void
  hint?: string
  error?: string
}

type End = keyof PlayTime

const END_LABEL: Record<End, string> = { start: 'Bắt đầu', end: 'Kết thúc' }
const SHEET_TITLE: Record<End, string> = { start: 'Giờ bắt đầu', end: 'Giờ kết thúc' }
const HOURS = Array.from({ length: 24 }, (_, h) => h)

/**
 * Ô Giờ chơi: hai ô Bắt đầu và Kết thúc; bấm vào ô thì mở sheet chọn giờ (lưới 00–23, sáu cột) và
 * phút (:00/:15/:30/:45). Không dùng `<input type="time">` vì iOS bỏ qua `step`.
 */
export function PlayTimeField({ label, value, onChange, hint, error }: PlayTimeFieldProps) {
  const id = useId()
  const [picking, setPicking] = useState<End | null>(null)
  // Giữ đầu mút vừa mở để sheet vẫn có tiêu đề đúng trong lúc trượt xuống.
  const [lastPicked, setLastPicked] = useState<End>('start')
  const [draft, setDraft] = useState<[number, number]>([18, 30])

  function open(end: End) {
    setDraft(split(value[end]))
    setLastPicked(end)
    setPicking(end)
  }

  function done() {
    if (picking) onChange({ ...value, [picking]: clockTime(...draft) })
    setPicking(null)
  }

  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  // Lỗi duy nhất có thể có là giờ kết thúc không sau giờ bắt đầu: đánh dấu ô Kết thúc.
  const timeBox = (end: End) => {
    const invalid = !!error && end === 'end'
    return (
      <div>
        <span className="sub-label" aria-hidden="true">
          {END_LABEL[end]}
        </span>
        <button
          type="button"
          className={invalid ? 'time-box invalid' : 'time-box'}
          aria-label={`${SHEET_TITLE[end]}: ${value[end]}`}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          onClick={() => open(end)}
        >
          <span>{value[end]}</span>
          <Icon name="clock" />
        </button>
      </div>
    )
  }
  return (
    <div className="field" role="group" aria-labelledby={`${id}-label`}>
      <span className="field-label" id={`${id}-label`}>
        {label}
      </span>
      <div className="time-row">
        {timeBox('start')}
        <span className="dash" aria-hidden="true">
          –
        </span>
        {timeBox('end')}
      </div>
      {hint && !error && (
        <span className="hint" id={`${id}-hint`}>
          {hint}
        </span>
      )}
      {error && (
        <span className="error-text" id={`${id}-error`} role="alert">
          {error}
        </span>
      )}

      <Sheet
        open={picking !== null}
        title={SHEET_TITLE[picking ?? lastPicked]}
        onClose={() => setPicking(null)}
        footer={
          <Button full variant="primary" onClick={done}>
            Xong · {clockTime(...draft)}
          </Button>
        }
      >
        <span className="sub-label" id={`${id}-hours`}>
          Giờ
        </span>
        <div className="hour-grid" role="group" aria-labelledby={`${id}-hours`}>
          {HOURS.map((h) => (
            <button key={h} type="button" aria-pressed={draft[0] === h} onClick={() => setDraft([h, draft[1]])}>
              {String(h).padStart(2, '0')}
            </button>
          ))}
        </div>
        <span className="sub-label" id={`${id}-minutes`}>
          Phút
        </span>
        <div className="min-row" role="group" aria-labelledby={`${id}-minutes`}>
          {PLAY_TIME_MINUTES.map((m) => (
            <button key={m} type="button" aria-pressed={draft[1] === m} onClick={() => setDraft([draft[0], m])}>
              :{String(m).padStart(2, '0')}
            </button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

/** `HH:mm` → [giờ, phút]; phút lệch bậc 15 thì lùi về bậc gần nhất bên dưới. */
function split(time: ClockTime): [number, number] {
  const [h, m] = time.split(':').map(Number)
  return [Number.isInteger(h) ? h! : 18, Math.floor((Number.isInteger(m) ? m! : 30) / 15) * 15]
}
