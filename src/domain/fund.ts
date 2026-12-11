// Dòng sổ, Số dư và tóm tắt thu/chi của Quỹ (spec #1, Quy tắc tính: "Dòng sổ của Quỹ";
// ADR 0002: Quỹ tính theo tiền mặt; ADR 0003: thứ tự cùng ngày; ADR 0004: chi của Buổi chơi).

import { monthsBetween } from './dates'
import { compareEvents, type OrderedEvent } from './eventOrder'
import type { FundState, FundWarning, LedgerEntry, MonthlySummary, SessionResult } from './ledger'
import { isMember } from './membership'
import { effectiveMonthlyFee } from './monthlyFees'
import { deriveSessions } from './sessions'
import type { GroupData, IsoDate, Vnd } from './types'

/** Dòng sổ chưa có Số dư sau dòng (Omit phân phối trên từng loại dòng sổ). */
type PendingEntry = WithoutBalance<LedgerEntry>
type WithoutBalance<E> = E extends unknown ? Omit<E, 'balanceAfter'> : never

type FundEvent = OrderedEvent & { entry: PendingEntry }

/**
 * Quỹ tính đến hết ngày `asOf`: chỉ các bản ghi có ngày ≤ `asOf` thành dòng sổ, nên Buổi chơi tạo
 * trước cho ngày tương lai chưa trừ Số dư hiện tại (ADR 0004).
 */
export function deriveFund(group: GroupData, sessions: Record<string, SessionResult>, asOf: IsoDate): FundState {
  const { events, warnings } = fundEvents(group, sessions)

  let balance = group.opening.balance
  const entries: LedgerEntry[] = []
  for (const { entry } of events.filter((e) => e.date <= asOf).sort(compareEvents)) {
    balance += entry.amount
    entries.push({ ...entry, balanceAfter: balance } as LedgerEntry)
  }

  return { balance, entries, monthlySummaries: summarize(group.opening, entries, asOf), warnings }
}

/**
 * Số tiền Điều chỉnh cho một lần Kiểm quỹ ngày `date`: tiền mặt đếm được − Số dư đến hết ngày đó
 * (gồm mọi bản ghi đã có trong ngày, kể cả Điều chỉnh đã ghi trước). Bằng 0 thì không ghi Điều chỉnh.
 */
export function cashCountAdjustment(group: GroupData, date: IsoDate, countedCash: Vnd): Vnd {
  return countedCash - deriveFund(group, deriveSessions(group), date).balance
}

function fundEvents(group: GroupData, sessions: Record<string, SessionResult>) {
  const events: FundEvent[] = []
  const warnings: FundWarning[] = []
  const add = (record: { id: string; createdAt: number }, group: OrderedEvent['group'], entry: PendingEntry) => {
    if (entry.amount !== 0) events.push({ id: record.id, createdAt: record.createdAt, date: entry.date, group, entry })
  }

  for (const purchase of group.shuttlePurchases) {
    add(purchase, 'shuttlePurchase', {
      kind: 'shuttlePurchase',
      date: purchase.date,
      sourceId: purchase.id,
      amount: -purchase.amount,
    })
  }

  // Mỗi Buổi chơi: một dòng chi, rồi các khoản thu theo thứ tự Người tham gia. Các dòng cùng khoá
  // thứ tự nên sắp xếp ổn định giữ nguyên thứ tự này.
  for (const session of group.sessions) {
    const result = sessions[session.id]
    if (!result) continue
    const personalCost = result.shares.reduce((total, line) => total + line.personalCosts, 0)
    add(session, 'session', {
      kind: 'sessionExpense',
      date: session.date,
      sourceId: session.id,
      amount: -(result.courtFee + result.sharedCostTotal + personalCost),
      courtFee: result.courtFee,
      sharedCost: result.sharedCostTotal,
      personalCost,
    })
    // Chưa chốt cầu: chưa ghi nhận Khách đã trả (GLOSSARY: Chưa chốt cầu).
    if (result.unsettled) continue
    for (const line of result.shares) {
      if (!line.paid) continue
      add(session, 'session', {
        kind: line.role === 'guest' && line.inSplitCount ? 'guestShare' : 'personalCostReimbursement',
        date: session.date,
        sourceId: session.id,
        playerId: line.playerId,
        amount: line.amountDue,
      })
    }
  }

  for (const fee of group.monthlyFees) {
    const amount = effectiveMonthlyFee(group.monthlyFees, fee.month)
    for (const [playerId, paidOn] of Object.entries(fee.paidOn)) {
      if (!isMember(group.memberships, playerId, fee.month)) {
        warnings.push({ kind: 'monthlyFeePaidByNonMember', month: fee.month, playerId })
      }
      if (amount === null) {
        warnings.push({ kind: 'monthlyFeePaidWithoutFee', month: fee.month, playerId })
        continue
      }
      // Cùng một bản ghi Phí tháng: phân xử theo Người chơi để thứ tự luôn xác định.
      add({ id: `${fee.id}/${playerId}`, createdAt: fee.createdAt }, 'other', {
        kind: 'monthlyFee',
        date: paidOn,
        sourceId: fee.id,
        month: fee.month,
        playerId,
        amount,
      })
    }
  }

  for (const transaction of group.otherTransactions) {
    add(transaction, 'other', {
      kind: 'otherTransaction',
      date: transaction.date,
      sourceId: transaction.id,
      description: transaction.description,
      amount: transaction.direction === 'income' ? transaction.amount : -transaction.amount,
    })
  }

  for (const adjustment of group.adjustments) {
    add(adjustment, 'other', { kind: 'adjustment', date: adjustment.date, sourceId: adjustment.id, amount: adjustment.amount })
  }

  return { events, warnings }
}

function summarize(opening: GroupData['opening'], entries: readonly LedgerEntry[], asOf: IsoDate): MonthlySummary[] {
  let closingBalance = opening.balance
  let i = 0
  return monthsBetween(opening.date.slice(0, 7), asOf.slice(0, 7)).map((month) => {
    let income = 0
    let expense = 0
    // Dòng sổ trước tháng Mở sổ (dữ liệu lỗi) được gộp vào tháng đầu tiên để Số dư cuối tháng luôn đúng.
    for (; i < entries.length && entries[i]!.date.slice(0, 7) <= month; i++) {
      const { amount, balanceAfter } = entries[i]!
      if (amount > 0) income += amount
      else expense -= amount
      closingBalance = balanceAfter
    }
    return { month, income, expense, net: income - expense, closingBalance }
  })
}
