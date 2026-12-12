import { useLocation } from 'wouter'
import { useCanWrite, useCurrentGroup } from '../../app/groupLedger'
import { paths } from '../../app/routes'
import { Button, Dock, MoreLoader, Screen, TopBar, formatDate, formatSignedVnd, Empty, useIncrementalList } from '../../ui'

/** Danh sách Giao dịch khác, mới nhất trước (user stories 62–63); bấm vào để sửa hoặc xoá. Người xem chỉ xem. */
export function OtherTransactionsScreen() {
  const { group, data } = useCurrentGroup()
  const canWrite = useCanWrite()
  const [, navigate] = useLocation()
  const transactions = [...data.otherTransactions].sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? 1 : -1) : b.createdAt - a.createdAt,
  )
  const list = useIncrementalList(transactions)

  return (
    <Screen withDock>
      <TopBar title="Giao dịch khác" backTo={paths.features(group.id)} />
      <div className="pad">
        <p className="note">Khoản thu hoặc chi của Quỹ không thuộc Buổi chơi, Phí tháng hay Lần nhập cầu (mua lưới, tài trợ…).</p>
        <div role="list" aria-label="Giao dịch khác">
          {list.shown.map((t) => (
            <div role="listitem" key={t.id} aria-label={t.description} className={canWrite ? 'list-row row-link' : 'list-row'}>
              {canWrite ? (
                <button type="button" className="row-button" onClick={() => navigate(paths.otherTransaction(group.id, t.id))}>
                  <b>{t.description}</b>
                  <small>
                    {formatDate(t.date)} · {t.direction === 'income' ? 'Thu' : 'Chi'}
                  </small>
                </button>
              ) : (
                <div className="grow">
                  <b>{t.description}</b>
                  <small>
                    {formatDate(t.date)} · {t.direction === 'income' ? 'Thu' : 'Chi'}
                  </small>
                </div>
              )}
              <span className={t.direction === 'income' ? 'amount in' : 'amount out'}>
                {formatSignedVnd(t.direction === 'income' ? t.amount : -t.amount)}
              </span>
            </div>
          ))}
        </div>
        {list.loader && <MoreLoader {...list.loader} />}
        {transactions.length === 0 && <Empty>Chưa có Giao dịch khác nào.</Empty>}
      </div>
      {canWrite && (
        <Dock>
          <Button full variant="primary" icon="plus" onClick={() => navigate(paths.newOtherTransaction(group.id))}>
            Ghi thu hoặc chi
          </Button>
        </Dock>
      )}
    </Screen>
  )
}
