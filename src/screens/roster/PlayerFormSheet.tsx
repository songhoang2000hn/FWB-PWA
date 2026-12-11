import { useState, type FormEvent } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { playerNameTaken, type Player } from '../../domain'
import { Button, Sheet, TextField, usePresence, useToast } from '../../ui'
import { useRosterWrites } from './rosterWrites'

export interface PlayerFormSheetProps {
  open: boolean
  /** Sửa Người chơi này; bỏ trống là thêm Người chơi mới vào Danh bạ. */
  player?: Player
  /** Tên điền sẵn khi thêm mới (ví dụ chữ đang gõ trong ô tìm). */
  initialName?: string
  onClose: () => void
  /** Gọi sau khi đã ghi, với `id` của Người chơi (có ngay kể cả khi offline). */
  onSaved?: (playerId: string) => void
}

/** Sheet thêm hoặc sửa Người chơi: tên và ghi chú tuỳ chọn (user stories 18, 19). */
export function PlayerFormSheet(props: PlayerFormSheetProps) {
  // Dựng lại form mỗi lần mở để bắt đầu từ giá trị ban đầu.
  const present = usePresence(props.open)
  return present ? <PlayerForm {...props} /> : null
}

function PlayerForm({ open, player, initialName = '', onClose, onSaved }: PlayerFormSheetProps) {
  const { data } = useCurrentGroup()
  const writes = useRosterWrites()
  const toast = useToast()
  const [name, setName] = useState(player?.name ?? initialName)
  const [note, setNote] = useState(player?.note ?? '')
  const [showErrors, setShowErrors] = useState(false)
  const formId = player ? `player-form-${player.id}` : 'player-form-new'

  const error = !name.trim()
    ? 'Nhập tên Người chơi.'
    : playerNameTaken(data.players, name, player?.id)
      ? 'Danh bạ đã có Người chơi tên này. Thêm chữ để phân biệt, ví dụ "Minh (Tú)".'
      : undefined

  function submit(event: FormEvent) {
    event.preventDefault()
    if (error) {
      setShowErrors(true)
      return
    }
    if (player) {
      writes.updatePlayer(player.id, { name, note })
      toast('Đã lưu')
      onSaved?.(player.id)
    } else {
      const id = writes.createPlayer({ name, note })
      toast(`Đã thêm ${name.trim()} vào Danh bạ`)
      onSaved?.(id)
    }
    onClose()
  }

  return (
    <Sheet
      open={open}
      title={player ? 'Sửa Người chơi' : 'Thêm Người chơi'}
      onClose={onClose}
      footer={
        <>
          <Button variant="cancel" onClick={onClose}>
            Huỷ
          </Button>
          <Button variant="primary" type="submit" form={formId}>
            {player ? 'Lưu' : 'Thêm'}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        <TextField
          label="Tên"
          placeholder="Ví dụ: Văn Hoàng"
          value={name}
          onChange={setName}
          error={showErrors ? error : undefined}
          autoComplete="off"
          maxLength={60}
          autoFocus={!player}
        />
        <TextField
          label="Ghi chú (tuỳ chọn)"
          placeholder="Ví dụ: bạn của Hiếu, chơi tay trái"
          value={note}
          onChange={setNote}
          autoComplete="off"
          maxLength={200}
        />
        {!player && <p className="note">Người chơi mới chơi với tư cách Khách cho đến khi bắt đầu Kỳ thành viên.</p>}
      </form>
    </Sheet>
  )
}
