import { useState } from 'react'
import { useLocation, useParams } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { ConfirmDelete, ListRow, OptionRow, Screen, TopBar, formatDate, formatDayMonth, formatSignedVnd, useToast } from '../../ui'
import { useFundWrites } from './fundWrites'

/** Chi tiết một Điều chỉnh (sinh ra từ Kiểm quỹ) và xoá khi Kiểm quỹ nhầm (user story 67). */
export function AdjustmentScreen() {
  const { adjustmentId } = useParams<{ adjustmentId: string }>()
  const { group, data } = useCurrentGroup()
  const [, navigate] = useLocation()
  const writes = useFundWrites()
  const toast = useToast()
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const back = paths.cashCount(group.id)
  const adjustment = data.adjustments.find((a) => a.id === adjustmentId)

  if (!adjustment) {
    return (
      <Screen>
        <TopBar title="Điều chỉnh" backTo={back} />
        <p className="empty">Không tìm thấy Điều chỉnh này. Có thể đã bị xoá.</p>
      </Screen>
    )
  }

  const name = `Điều chỉnh ${formatDayMonth(adjustment.date)}`
  return (
    <Screen>
      <TopBar title={name} backTo={back} />
      <div className="pad">
        <ListRow title="Ngày" trailing={<span>{formatDate(adjustment.date)}</span>} />
        <ListRow
          title={adjustment.amount > 0 ? 'Thu (tiền mặt thừa so với sổ)' : 'Chi (tiền mặt thiếu so với sổ)'}
          trailing={
            <b className={adjustment.amount > 0 ? 'amount in' : 'amount out'} data-testid="adjustment-amount">
              {formatSignedVnd(adjustment.amount)}
            </b>
          }
        />
        {adjustment.note && <ListRow title="Ghi chú" subtitle={adjustment.note} />}
        <p className="note">Điều chỉnh sinh ra từ Kiểm quỹ. Nếu đếm nhầm, xoá Điều chỉnh này rồi Kiểm quỹ lại.</p>
        <div style={{ marginTop: 16 }}>
          <OptionRow icon="trash" title="Xoá Điều chỉnh" danger trailing={null} onClick={() => setConfirmingDelete(true)} />
        </div>
      </div>
      <ConfirmDelete
        open={confirmingDelete}
        what={name}
        consequence="Số dư sẽ được tính lại như chưa có Điều chỉnh này."
        onConfirm={() => {
          navigate(back, { replace: true })
          writes.removeAdjustment(adjustment.id)
          toast(`Đã xoá ${name}`)
        }}
        onCancel={() => setConfirmingDelete(false)}
      />
    </Screen>
  )
}
