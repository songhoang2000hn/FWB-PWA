import { useState } from 'react'
import { useCurrentGroup } from '../../app/groupLedger'
import { isMember, playerNameTaken, type YearMonth } from '../../domain'
import { Icon, SearchInput, Sheet, useToast } from '../../ui'
import { useRosterWrites } from '../roster'

export interface AddParticipantSheetProps {
  open: boolean
  /** Tháng của Buổi chơi, để biết ai là Thành viên cố định. */
  month: YearMonth
  /** Người chơi đã có trong Buổi chơi. */
  excluded: string[]
  onAdd: (playerId: string) => void
  onClose: () => void
}

/**
 * Thêm Khách từ Danh bạ, hoặc gõ tên để thêm nhanh Khách mới vào Danh bạ (user stories 20, 39).
 * Thành viên cố định đã bỏ khỏi Buổi chơi cũng thêm lại được từ đây.
 */
export function AddParticipantSheet(props: AddParticipantSheetProps) {
  return props.open ? <AddParticipant {...props} /> : null
}

function AddParticipant({ month, excluded, onAdd, onClose }: AddParticipantSheetProps) {
  const { data } = useCurrentGroup()
  const writes = useRosterWrites()
  const toast = useToast()
  const [query, setQuery] = useState('')
  const q = query.trim().toLocaleLowerCase('vi')

  const candidates = data.players
    .filter((p) => !excluded.includes(p.id))
    .filter((p) => !q || p.name.toLocaleLowerCase('vi').includes(q))
    .map((player) => ({ player, member: isMember(data.memberships, player.id, month) }))
    .sort((a, b) => Number(b.member) - Number(a.member) || a.player.name.localeCompare(b.player.name, 'vi'))
  const canAddNew = q !== '' && !playerNameTaken(data.players, query)

  function addNew() {
    const name = query.trim().replace(/\s+/g, ' ')
    const playerId = writes.createPlayer({ name })
    toast(`Đã thêm ${name} vào Danh bạ`)
    onAdd(playerId)
    onClose()
  }

  return (
    <Sheet open title="Thêm Khách" onClose={onClose}>
      <SearchInput label="Tên Khách" placeholder="Tìm trong Danh bạ hoặc gõ tên mới" value={query} onChange={setQuery} autoFocus />
      <div role="list" aria-label="Người chơi có thể thêm" style={{ marginTop: 8 }}>
        {candidates.slice(0, 30).map(({ player, member }) => (
          <div role="listitem" key={player.id}>
            <button
              type="button"
              className="option-row"
              onClick={() => {
                onAdd(player.id)
                onClose()
              }}
            >
              <span className="grow">
                <b>{player.name}</b>
                <small className="sub">
                  {member ? 'Thành viên cố định, đã bỏ khỏi Buổi chơi này' : player.note ? `Khách · ${player.note}` : 'Khách'}
                </small>
              </span>
              <Icon name="plus" />
            </button>
          </div>
        ))}
        {canAddNew && (
          <div role="listitem">
            <button type="button" className="option-row" onClick={addNew}>
              <span className="grow">
                <b>Thêm “{query.trim()}”</b>
                <small className="sub">Khách mới, lưu vào Danh bạ</small>
              </span>
              <Icon name="plus" />
            </button>
          </div>
        )}
        {candidates.length === 0 && !canAddNew && (
          <p className="empty">{q ? 'Không có ai tên như vậy.' : 'Mọi người trong Danh bạ đều đã có trong Buổi chơi. Gõ tên để thêm Khách mới.'}</p>
        )}
      </div>
    </Sheet>
  )
}
