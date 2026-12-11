// Các tab của Nhóm. Nội dung chi tiết do các issue sau làm (#10 Buổi chơi, #11 Phí tháng,
// #12 Kho cầu, #13 Tổng quan); ở đây là khung có tiêu đề.
import { useState } from 'react'
import { useCurrentGroup } from '../app/groupLedger'
import { Placeholder, TopBar, formatVnd } from '../ui'
import { GroupButton, GroupSwitcherSheet } from './GroupSwitcher'

/** Tab Tổng quan: header có nút chọn Nhóm, Số dư của Quỹ. */
export function OverviewTab() {
  const { group, ledger } = useCurrentGroup()
  const [switching, setSwitching] = useState(false)
  return (
    <>
      <header className="topbar">
        <span className="logo">
          <img src="/favicon.svg" alt="FWB" width={32} height={32} />
        </span>
        <GroupButton name={group.name} onClick={() => setSwitching(true)} />
      </header>
      <h1 className="visually-hidden">Tổng quan</h1>
      <section className="hero" aria-label="Số dư Quỹ">
        <div className="label">Số dư Quỹ</div>
        <div className="figure" data-testid="fund-balance">
          {formatVnd(ledger.fund.balance)}
        </div>
      </section>
      <Placeholder>Kho cầu, Công nợ và thu chi gần đây sẽ hiện ở đây.</Placeholder>
      <GroupSwitcherSheet open={switching} onClose={() => setSwitching(false)} currentGroupId={group.id} />
    </>
  )
}

export function SessionsTab() {
  return (
    <>
      <TopBar title="Buổi chơi" />
      <Placeholder>Danh sách Buổi chơi sẽ hiện ở đây.</Placeholder>
    </>
  )
}

export function MonthlyFeesTab() {
  return (
    <>
      <TopBar title="Phí tháng" />
      <Placeholder>Phí tháng của Thành viên cố định sẽ hiện ở đây.</Placeholder>
    </>
  )
}

export function ShuttleStockTab() {
  return (
    <>
      <TopBar title="Kho cầu" />
      <Placeholder>Kho cầu và các Lần nhập cầu sẽ hiện ở đây.</Placeholder>
    </>
  )
}
