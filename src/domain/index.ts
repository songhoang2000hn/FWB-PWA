// Module domain: TypeScript thuần, không import Firebase, React hay code ngoài src/domain.
// Mọi quy tắc tính tiền (Số dư, Kho cầu, Giá bình quân, Phần chia, Công nợ) nằm ở đây (ADR 0001).
// Lint chặn import sai chỗ — xem .oxlintrc.json.
// Điểm vào công khai duy nhất của module: lớp dữ liệu và UI chỉ import từ đây.
export { deriveLedger } from './deriveLedger'
export { todayInVietnam } from './dates'
export { cashCountAdjustment } from './fund'
export { SHUTTLES_PER_TUBE } from './shuttleStock'
export { defaultParticipants, isMember, membersInMonth, overlappingMemberships, type MembershipCandidate } from './membership'
export { effectiveMonthlyFee } from './monthlyFees'
export { defaultCourtFee } from './sessions'
export { shareMessage } from './shareMessage'
export type * from './types'
export type * from './ledger'
