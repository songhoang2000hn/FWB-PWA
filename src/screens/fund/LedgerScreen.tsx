import { useLocation, useSearch } from 'wouter'
import { useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import {
  Icon,
  LinkButton,
  ListRow,
  MonthField,
  MoreLoader,
  Panel,
  Screen,
  TopBar,
  formatSignedVnd,
  formatVnd,
  useIncrementalList,
} from '../../ui'
import { fundWarningText, ledgerEntryKey } from './fundText'
import { LedgerRow } from './LedgerRow'

const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/

/**
 * Sổ thu chi của Quỹ (user stories 68–70): lọc theo tháng (từ tháng Mở sổ đến tháng hiện tại), tóm
 * tắt đầu tháng / thu / chi / cuối tháng, dòng sổ mới nhất trước với Số dư sau mỗi dòng; bấm vào dòng
 * để đến bản ghi gốc. Cảnh báo của Quỹ hiện trên cùng.
 */
export function LedgerScreen() {
  const { group, data, ledger, today } = useCurrentGroup()
  const [, navigate] = useLocation()
  const { entries, monthlySummaries, warnings } = ledger.fund

  const currentMonth = today.slice(0, 7)
  const openingMonth = data.opening.date.slice(0, 7)
  const maxMonth = currentMonth < openingMonth ? openingMonth : currentMonth
  const requested = new URLSearchParams(useSearch()).get('month')
  const wanted = requested && MONTH_PATTERN.test(requested) ? requested : currentMonth
  const month = wanted < openingMonth ? openingMonth : wanted > maxMonth ? maxMonth : wanted

  const summary = monthlySummaries.find((s) => s.month === month)
  const monthEntries = entries.filter((e) => e.date.slice(0, 7) === month).reverse()
  const list = useIncrementalList(monthEntries, month)

  return (
    <Screen>
      <TopBar title="Sổ" backTo={paths.features(group.id)} />
      <div className="pad">
        {warnings.map((warning) => (
          <p key={`${warning.kind}/${warning.month}/${warning.playerId}`} className="warning" role="status">
            <Icon name="alert" />
            <span>
              {fundWarningText(warning, data)}{' '}
              <LinkButton onClick={() => navigate(paths.monthlyFees(group.id, warning.month))}>Mở Phí tháng</LinkButton>
            </span>
          </p>
        ))}

        <MonthField
          label="Tháng"
          value={month}
          min={openingMonth}
          max={maxMonth}
          onChange={(m) => navigate(paths.ledger(group.id, m), { replace: true })}
        />

        {summary && (
          <Panel icon="chart" title="Tóm tắt tháng" label="Tóm tắt tháng">
            <div data-testid="ledger-summary">
              <ListRow title="Đầu tháng" trailing={<span className="amount">{formatVnd(summary.closingBalance - summary.net)}</span>} />
              <ListRow title="Thu" trailing={<span className="amount in">{formatSignedVnd(summary.income)}</span>} />
              <ListRow title="Chi" trailing={<span className="amount out">{formatSignedVnd(-summary.expense)}</span>} />
              <div className="panel-total">
                <ListRow
                  title={<b>{month === currentMonth ? 'Số dư hiện tại' : 'Cuối tháng'}</b>}
                  trailing={<b className="amount">{formatVnd(summary.closingBalance)}</b>}
                />
              </div>
            </div>
          </Panel>
        )}

        <Panel icon="list" title="Thu chi" label="Thu chi trong tháng" aside={<span className="panel-count">{monthEntries.length}</span>}>
          <div role="list" aria-label="Dòng sổ">
            {list.shown.map((entry) => (
              <LedgerRow key={ledgerEntryKey(entry)} entry={entry} />
            ))}
          </div>
          {list.loader && <MoreLoader {...list.loader} />}
          {monthEntries.length === 0 && <p className="panel-note">Tháng này chưa có khoản thu chi nào.</p>}
        </Panel>
      </div>
    </Screen>
  )
}
