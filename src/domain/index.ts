// Module domain: TypeScript thuần, không import Firebase, React hay code ngoài src/domain.
// Mọi quy tắc tính tiền (Số dư, Kho cầu, Giá bình quân, Phần chia, Công nợ) nằm ở đây (ADR 0001).
// Lint chặn import sai chỗ — xem .oxlintrc.json.
// Điểm vào công khai duy nhất của module: lớp dữ liệu và UI chỉ import từ đây.
export { deriveLedger } from './deriveLedger'
export { nextMonth, previousMonth, todayInVietnam } from './dates'
export { cashCountAdjustment } from './fund'
export { FUND_QR_MAX_LENGTH, fundQrProblem, type FundQrProblem } from './fundQr'
export { SHUTTLES_PER_TUBE, splitIntoTubes } from './shuttleStock'
export {
  defaultParticipants,
  isMember,
  membershipProblem,
  membershipStatus,
  membersInMonth,
  overlappingMemberships,
  type MembershipCandidate,
  type MembershipProblem,
  type MembershipStatus,
} from './membership'
export { effectiveMonthlyFee } from './monthlyFees'
export { defaultCourtFee, unsettledPastSessions } from './sessions'
export {
  DEFAULT_PLAY_TIME,
  PLAY_TIME_MINUTES,
  clockTime,
  compareSessions,
  defaultPlayTime,
  isClockTime,
  playTimeProblem,
  type PlayTimeProblem,
} from './playTime'
export { shareMessage } from './shareMessage'
export {
  isPlayerReferenced,
  linkedPlayer,
  playerHistory,
  playerNameTaken,
  type PaidMonthlyFee,
  type PlayerHistory,
  type PlayerSessionLine,
} from './roster'
export {
  accountGroups,
  canWrite,
  groupRole,
  inviteProblem,
  isEmail,
  normalizeEmail,
  pendingInvitationOf,
  type GroupAccess,
  type GroupAccount,
  type GroupRole,
  type Invitation,
  type InvitationKind,
  type InvitationStatus,
  type InviteProblem,
} from './access'
export {
  ANSWERED_STATUSES,
  deriveNotifications,
  isUnread,
  nextReadAt,
  notificationText,
  unreadCount,
  type AppNotification,
  type NotificationKind,
  type NotificationPart,
} from './notifications'
export type * from './types'
export type * from './ledger'
