import { useState } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { isMember, playerNameTaken, type YearMonth } from '../../domain'
import { Button, Icon, SearchInput, Sheet, usePresence, useToast, Initials } from '../../ui'
import { useRosterWrites } from '../roster'

export interface AddParticipantSheetProps {
  open: boolean
  /** Tháng của Buổi chơi, để biết ai là Thành viên cố định. */
  month: YearMonth
  /** Người chơi đã có trong Buổi chơi. */
  excluded: string[]
  /** Thêm các Người chơi đã chọn (theo thứ tự chọn). */
  onAdd: (playerIds: string[]) => void
  onClose: () => void
}

/**
 * Thêm Khách từ Danh bạ, hoặc gõ tên để thêm nhanh Khách mới vào Danh bạ (user stories 20, 39).
 * Chọn được nhiều người rồi thêm một lần. Thành viên cố định đã bỏ khỏi Buổi chơi cũng thêm lại được
 * từ đây. Khách mới chỉ được lưu vào Danh bạ khi bấm Thêm.
 */
export function AddParticipantSheet(props: AddParticipantSheetProps) {
  const present = usePresence(props.open)
  return present ? <AddParticipant {...props} /> : null
}

/** Một người đã chọn: có sẵn trong Danh bạ (`playerId`) hoặc Khách mới chỉ có tên. */
type Pick = { playerId: string } | { newName: string }

function AddParticipant({ open, month, excluded, onAdd, onClose }: AddParticipantSheetProps) {
  const { data } = useCurrentGroup()
  const writes = useRosterWrites()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const [picks, setPicks] = useState<Pick[]>([])
  const q = query.trim().toLocaleLowerCase('vi')
  const newName = query.trim().replace(/\s+/g, ' ')

  const pickedIds = new Set(picks.flatMap((p) => ('playerId' in p ? [p.playerId] : [])))
  const newNames = picks.flatMap((p) => ('newName' in p ? [p.newName] : []))
  const candidates = data.players
    .filter((p) => !excluded.includes(p.id))
    .filter((p) => !q || p.name.toLocaleLowerCase('vi').includes(q))
    .map((player) => ({ player, member: isMember(data.memberships, player.id, month) }))
    .sort((a, b) => Number(b.member) - Number(a.member) || a.player.name.localeCompare(b.player.name, 'vi'))
  const canAddNew =
    q !== '' &&
    !playerNameTaken(data.players, query) &&
    !newNames.some((name) => name.toLocaleLowerCase('vi') === newName.toLocaleLowerCase('vi'))

  function togglePlayer(playerId: string) {
    setPicks((current) =>
      current.some((p) => 'playerId' in p && p.playerId === playerId)
        ? current.filter((p) => !('playerId' in p && p.playerId === playerId))
        : [...current, { playerId }],
    )
  }

  function pickNew() {
    setPicks((current) => [...current, { newName }])
    setQuery('')
  }

  function confirm() {
    const ids = picks.map((p) => {
      if ('playerId' in p) return p.playerId
      return writes.createPlayer({ name: p.newName })
    })
    if (newNames.length > 0) toast(`Đã thêm ${newNames.join(', ')} vào Danh bạ`)
    onAdd(ids)
    onClose()
  }

  return (
    <Sheet
      open={open}
      title="Thêm Khách"
      onClose={onClose}
      footer={
        <Button variant="primary" full disabled={picks.length === 0} onClick={confirm}>
          {picks.length === 0 ? 'Chọn người để thêm' : `Thêm ${picks.length} người`}
        </Button>
      }
    >
      <SearchInput label="Tên Khách" placeholder="Tìm trong Danh bạ hoặc gõ tên mới" value={query} onChange={setQuery} autoFocus />
      <div role="list" aria-label="Người chơi có thể thêm" style={{ marginTop: 8 }}>
        {newNames.map((name) => (
          <div role="listitem" key={`new-${name}`}>
            <PickRow
              title={name}
              subtitle="Khách mới, lưu vào Danh bạ khi thêm"
              selected
              onClick={() => setPicks((current) => current.filter((p) => !('newName' in p && p.newName === name)))}
            />
          </div>
        ))}
        {canAddNew && (
          <div role="listitem">
            <button type="button" className="option-row" onClick={pickNew}>
              <span className="grow">
                <b>Thêm “{newName}”</b>
                <small className="sub">Khách mới, lưu vào Danh bạ</small>
              </span>
              <Icon name="plus" />
            </button>
          </div>
        )}
        {candidates.slice(0, 30).map(({ player, member }) => (
          <div role="listitem" key={player.id}>
            <PickRow
              title={player.name}
              subtitle={member ? 'Thành viên cố định, đã bỏ khỏi Buổi chơi này' : player.note ? `Khách · ${player.note}` : 'Khách'}
              selected={pickedIds.has(player.id)}
              onClick={() => togglePlayer(player.id)}
            />
          </div>
        ))}
        {candidates.length === 0 && !canAddNew && newNames.length === 0 && (
          <p className="empty">{q ? 'Không có ai tên như vậy.' : 'Mọi người trong Danh bạ đều đã có trong Buổi chơi. Gõ tên để thêm Khách mới.'}</p>
        )}
      </div>
    </Sheet>
  )
}

/** Một dòng chọn được: bấm để chọn/bỏ chọn, ô đánh dấu ở bên phải. */
function PickRow({ title, subtitle, selected, onClick }: { title: string; subtitle: string; selected: boolean; onClick: () => void }) {
  return (
    <button type="button" className="option-row pick-row" aria-pressed={selected} onClick={onClick}>
      <Initials name={title} />
      <span className="grow">
        <b>{title}</b>
        <small className="sub">{subtitle}</small>
      </span>
      <span className="pick-box" aria-hidden="true">
        {selected && <Icon name="check" />}
      </span>
    </button>
  )
}
