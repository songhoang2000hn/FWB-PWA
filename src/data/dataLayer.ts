// Lớp dữ liệu: ánh xạ Firestore ⇄ kiểu dữ liệu gốc của module domain (spec #1, ADR 0001).
// Không tính toán gì ở đây: Số dư, Kho cầu, Giá bình quân, Phần chia, Công nợ không bao giờ được lưu.
//
// Cấu trúc Firestore:
//   groups/{groupId}                 { name, ownerId, roles, opening, fundQr?, createdAt, deletedAt? }
//   groups/{groupId}/players/{id}    Người chơi { name, note?, accountId?, createdAt }
//   groups/{groupId}/accounts/{uid}  Người xem { email, playerId, invitationId, joinedAt } (chỉ Thủ quỹ và chính
//                                    người đó đọc được, ADR 0010)
//   invitations/{id}                 Lời mời { groupId, groupName, inviterId, inviterName, email, kind, playerId?,
//                                    playerName?, playerNames?, status, createdAt, respondedAt?, responderId?, responderName? }
//   users/{uid}                      { notificationsReadAt?, email? } (mốc đọc Thông báo; email viết thường để Worker
//                                    push tìm người được mời; chỉ chính Tài khoản đó đọc, ghi)
//   users/{uid}/devices/{token}      thiết bị nhận push { createdAt, userAgent } (id là token FCM)
// `invitations/{id}.pushedStatus` do Worker push ghi (chống gửi trùng), client không ghi được.
//   groups/{groupId}/memberships/{id}, monthlyFees/{YYYY-MM}, sessions/{id},
//   shuttlePurchases/{id}, otherTransactions/{id}, adjustments/{id}
// `createdAt` lưu dạng Timestamp, đọc ra thành mili giây; do client gán khi tạo, không đổi khi sửa.
// `deletedAt` (Xoá Nhóm, xoá mềm) cũng lưu dạng Timestamp do client gán; Khôi phục thì xoá trường này.
// `accountId` của Người chơi là uid của Tài khoản Liên kết với người đó (GLOSSARY: Liên kết). Trong một Nhóm,
// mỗi uid Liên kết với nhiều nhất một Người chơi: Security Rules không truy vấn được nên app giữ điều này
// (chỉ cho Liên kết khi Tài khoản chưa có Người chơi nào, xem `linkedPlayer`). Tạo Nhóm thì ghi luôn Người chơi
// của Thủ quỹ (là Khách, không có Kỳ thành viên) trong cùng batch với tài liệu Nhóm.
// `roles` là map uid → 'viewer' (Người xem). Đồng ý Lời mời và Huỷ liên kết là một batch, Security Rules kiểm tra
// chéo các tài liệu trong batch (firestore.rules).

import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
} from 'firebase/auth'
import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocFromCache,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  waitForPendingWrites,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Query,
  type Unsubscribe,
} from 'firebase/firestore'
import { ANSWERED_STATUSES, DEFAULT_PLAY_TIME, normalizeEmail } from '../domain'
import type {
  Adjustment,
  CreatedAt,
  GroupAccount,
  GroupData,
  Invitation,
  InvitationKind,
  IsoDate,
  Membership,
  MonthlyFee,
  Opening,
  OtherTransaction,
  Player,
  Session,
  ShuttlePurchase,
  SourceRecord,
  Vnd,
  YearMonth,
} from '../domain'

export type { Unsubscribe }

/** Người dùng đang đăng nhập (Thủ quỹ). */
export interface CurrentUser {
  uid: string
  displayName: string | null
  email: string | null
  photoURL: string | null
}

/** Thông tin tài liệu Nhóm (không gồm các subcollection). */
export interface Group {
  id: string
  name: string
  ownerId: string
  /** uid → `'viewer'`: các Người xem của Nhóm (`groupRole`). */
  roles: Record<string, string>
  opening: Opening
  /** QR Quỹ: chuỗi thanh toán đã giải mã từ ảnh QR (ADR 0009); không có là Nhóm chưa có QR Quỹ. */
  fundQr?: string
  createdAt: CreatedAt
  /** Lúc Xoá Nhóm (mili giây); không có là Nhóm đang dùng. Dữ liệu của Nhóm đã xoá vẫn giữ nguyên. */
  deletedAt?: number
}

/** Một Nhóm kèm toàn bộ dữ liệu gốc của nó, sẵn sàng đưa vào `deriveLedger(data)`. */
export interface LoadedGroup {
  group: Group
  data: GroupData
}

/** Nội dung một bản ghi khi tạo: mọi trường trừ `id` và `createdAt` (lớp dữ liệu tự gán). */
export type RecordInput<T extends SourceRecord> = Omit<T, 'id' | 'createdAt'>

/**
 * Phần cần sửa của một bản ghi. Trường có mặt với giá trị `undefined` thì bị xoá khỏi tài liệu
 * (dùng cho trường tuỳ chọn như `note`). `id` và `createdAt` luôn bị bỏ qua.
 */
export type RecordPatch<T extends SourceRecord> = Partial<RecordInput<T>>

/**
 * Kết quả tạo mới: `id` có ngay (kể cả khi offline), còn `committed` chỉ xong khi server đã nhận.
 * Khi offline, `committed` chờ đến lúc có mạng; dữ liệu mới vẫn hiện ngay qua các hàm subscribe,
 * nên UI không cần chờ `committed` để đóng form, chỉ nên bắt lỗi của nó.
 */
export interface Created {
  id: string
  committed: Promise<void>
}

/** Tạo/sửa/xoá một loại bản ghi trong subcollection của Nhóm. */
export interface RecordStore<T extends SourceRecord> {
  /** Tạo bản ghi mới, `createdAt` = `Date.now()`. */
  create(groupId: string, input: RecordInput<T>): Created
  /** Sửa bản ghi; không đổi `createdAt`. Promise xong khi server đã nhận. */
  update(groupId: string, id: string, patch: RecordPatch<T>): Promise<void>
  /** Xoá bản ghi. Promise xong khi server đã nhận. */
  remove(groupId: string, id: string): Promise<void>
}

/** Mọi thao tác dữ liệu UI cần. Tạo bằng `createDataLayer`; app dùng bản `dataLayer` trong `src/data`. */
export interface DataLayer {
  /** Đăng nhập bằng Google (cửa sổ popup). Phiên được giữ khi mở lại app. */
  signInWithGoogle(): Promise<void>
  /** Đăng xuất. */
  signOut(): Promise<void>
  /** Theo dõi người dùng hiện tại; gọi ngay một lần khi đã biết trạng thái, `null` là chưa đăng nhập. */
  onUserChanged(callback: (user: CurrentUser | null) => void): Unsubscribe

  /**
   * Theo dõi danh sách Nhóm Tài khoản `uid` vào được: Nhóm `uid` là chủ gộp với Nhóm `uid` là Người xem (gồm
   * cả Nhóm đã xoá), sắp theo thời điểm tạo. Chỉ phát khi cả hai truy vấn đã có kết quả. `fromCache` là danh
   * sách chỉ đọc từ bộ nhớ đệm, có thể thiếu Nhóm (ví dụ mới chỉ có Nhóm vừa mở); khi server trả lời thì phát
   * lại với `fromCache: false`, kể cả khi danh sách không đổi.
   */
  subscribeGroups(
    uid: string,
    onNext: (groups: Group[], fromCache: boolean) => void,
    onError?: (error: Error) => void,
  ): Unsubscribe
  /**
   * Tạo Nhóm kèm Mở sổ (và QR Quỹ nếu có), chủ là người đang đăng nhập. Cùng một batch, thêm vào Danh bạ
   * Người chơi `myPlayerName` (là Khách) Liên kết với Tài khoản này. Ném lỗi nếu chưa đăng nhập.
   */
  createGroup(input: { name: string; opening: Opening; fundQr?: string; myPlayerName: string }): Created
  /** Sửa tên Nhóm, Mở sổ (thay cả khối Mở sổ) và/hoặc QR Quỹ (`fundQr: null` là xoá QR Quỹ). */
  updateGroup(groupId: string, patch: { name?: string; opening?: Opening; fundQr?: string | null }): Promise<void>
  /** Xoá Nhóm (xoá mềm): ghi `deletedAt`, không đụng tới subcollection nào. Promise xong khi server đã nhận. */
  deleteGroup(groupId: string): Promise<void>
  /** Khôi phục Nhóm đã xoá: bỏ trường `deletedAt`. Promise xong khi server đã nhận. */
  restoreGroup(groupId: string): Promise<void>
  /**
   * Theo dõi toàn bộ dữ liệu gốc của một Nhóm. Chỉ phát lần đầu khi tài liệu Nhóm và mọi
   * subcollection đều đã có dữ liệu, sau đó phát lại mỗi khi có thay đổi. Gặp lỗi (ví dụ không có
   * quyền, Nhóm không tồn tại) thì gọi `onError` một lần và ngừng theo dõi.
   */
  subscribeGroup(groupId: string, onNext: (loaded: LoadedGroup) => void, onError?: (error: Error) => void): Unsubscribe

  /** Theo dõi các Lời mời đang chờ gửi tới `email` (người được mời đọc khi chưa vào Nhóm), mới nhất trước. */
  subscribeMyInvitations(email: string, onNext: (invitations: Invitation[]) => void, onError?: (error: Error) => void): Unsubscribe
  /** Theo dõi các Lời mời đang chờ của Nhóm `groupId` mà Thủ quỹ `inviterId` đã gửi, mới nhất trước. */
  subscribeGroupInvitations(
    groupId: string,
    inviterId: string,
    onNext: (invitations: Invitation[]) => void,
    onError?: (error: Error) => void,
  ): Unsubscribe
  /**
   * Theo dõi các Lời mời Tài khoản `inviterId` đã gửi (mọi Nhóm) và đã được trả lời: `accepted`, `declined`,
   * `unlinked` (nguồn Thông báo phía người mời), mới trả lời nhất trước.
   */
  subscribeAnsweredInvitations(inviterId: string, onNext: (invitations: Invitation[]) => void, onError?: (error: Error) => void): Unsubscribe
  /** Theo dõi mốc đọc Thông báo cuối (`users/{uid}.notificationsReadAt`, mili giây); `null` là chưa đọc lần nào. */
  subscribeNotificationsReadAt(uid: string, onNext: (readAt: number | null) => void, onError?: (error: Error) => void): Unsubscribe
  /** Ghi mốc đọc Thông báo cuối của Tài khoản `uid` (mili giây). */
  markNotificationsRead(uid: string, readAt: number): Promise<void>
  /** Lưu email (viết thường) của Tài khoản `uid` vào `users/{uid}`, để Worker push tìm người được mời theo email. */
  saveAccountEmail(uid: string, email: string): Promise<void>
  /** Xong khi server đã nhận mọi bản ghi đang chờ trong bộ nhớ đệm (kể cả từ lần mở app trước). */
  waitForPendingWrites(): Promise<void>
  /** Lưu thiết bị nhận push của Tài khoản `uid` (`users/{uid}/devices/{token}`). */
  saveDevice(uid: string, token: string, userAgent: string): Promise<void>
  /** Theo dõi các Người xem đang vào Nhóm (`accounts`); chỉ Thủ quỹ gọi được. */
  subscribeGroupAccounts(groupId: string, onNext: (accounts: GroupAccount[]) => void, onError?: (error: Error) => void): Unsubscribe
  /**
   * Thủ quỹ tạo Lời mời (kiểm tra `inviteProblem` trước khi gọi). Email được chuẩn hoá (viết thường).
   * `playerNames` (Lời mời vào Nhóm) là tên các Người chơi trong Danh bạ, để người được mời được cảnh báo trùng tên.
   */
  createInvitation(input: {
    groupId: string
    groupName: string
    inviterName: string
    email: string
    kind: InvitationKind
    playerId?: string
    playerName?: string
    playerNames?: string[]
  }): Created
  /** Thủ quỹ huỷ một Lời mời đang chờ. */
  cancelInvitation(invitationId: string): Promise<void>
  /** Người được mời từ chối Lời mời (ghi `responderId` để Worker push biết ai trả lời). */
  declineInvitation(invitationId: string): Promise<void>
  /**
   * Người được mời đồng ý, trong một batch: Lời mời thành `accepted`, `roles.<uid> = 'viewer'`, tạo
   * `accounts/<uid>`, và Liên kết Người chơi trong Lời mời (Lời mời Liên kết) hoặc thêm Người chơi `newPlayer`
   * (là Khách) mang Liên kết của mình (Lời mời vào Nhóm). Promise xong khi server đã nhận.
   */
  acceptInvitation(invitation: Invitation, newPlayer?: { name: string; note?: string }): Promise<void>
  /**
   * Huỷ liên kết Người xem `accountUid` khỏi Nhóm, trong một batch: Lời mời đã đồng ý thành `unlinked` (Người xem
   * tự làm) hoặc `removed` (Thủ quỹ làm), bỏ `roles.<uid>`, xoá `accounts/<uid>`, bỏ `accountId` của Người chơi.
   * Người chơi và lịch sử giữ nguyên. Promise xong khi server đã nhận, trả về id Lời mời.
   */
  unlinkAccount(groupId: string, accountUid: string): Promise<string>

  players: RecordStore<Player>
  memberships: RecordStore<Membership>
  sessions: RecordStore<Session>
  shuttlePurchases: RecordStore<ShuttlePurchase>
  otherTransactions: RecordStore<OtherTransaction>
  adjustments: RecordStore<Adjustment>

  /** Đặt mức Phí tháng cho `month`; `null` để bỏ mức riêng (lấy theo tháng trước). */
  setMonthlyFeeAmount(groupId: string, month: YearMonth, amount: Vnd | null): Promise<void>
  /** Đánh dấu Người chơi đã đóng Phí tháng `month` vào ngày `paidOn`. */
  markMonthlyFeePaid(groupId: string, month: YearMonth, playerId: string, paidOn: IsoDate): Promise<void>
  /** Bỏ đánh dấu đã đóng Phí tháng. */
  unmarkMonthlyFeePaid(groupId: string, month: YearMonth, playerId: string): Promise<void>
}

/** Tên subcollection trùng tên trường tương ứng trong `GroupData`. */
const RECORD_COLLECTIONS = [
  'players',
  'memberships',
  'monthlyFees',
  'sessions',
  'shuttlePurchases',
  'otherTransactions',
  'adjustments',
] as const satisfies readonly Exclude<keyof GroupData, 'opening'>[]

type RecordCollection = (typeof RECORD_COLLECTIONS)[number]

/** Tạo lớp dữ liệu trên một Firestore và Auth cụ thể (app thật hoặc emulator trong test). */
export function createDataLayer(db: Firestore, auth: Auth): DataLayer {
  const groupRef = (groupId: string) => doc(db, 'groups', groupId)
  const recordsRef = (groupId: string, name: RecordCollection) => collection(db, 'groups', groupId, name)
  const monthlyFeeRef = (groupId: string, month: YearMonth) => doc(recordsRef(groupId, 'monthlyFees'), month)

  function recordStore<T extends SourceRecord>(name: Exclude<RecordCollection, 'monthlyFees'>): RecordStore<T> {
    return {
      create(groupId, input) {
        const ref = doc(recordsRef(groupId, name))
        const committed = setDoc(ref, { ...withoutUndefined(withoutKeys(input)), createdAt: Timestamp.now() })
        return { id: ref.id, committed }
      },
      update(groupId, id, patch) {
        return updateDoc(doc(recordsRef(groupId, name), id), toUpdate(withoutKeys(patch)))
      },
      remove(groupId, id) {
        return deleteDoc(doc(recordsRef(groupId, name), id))
      },
    }
  }

  /** Ghi gộp vào tài liệu Phí tháng; gán `createdAt` nếu tài liệu chưa có. */
  async function writeMonthlyFee(groupId: string, month: YearMonth, fields: DocumentData) {
    const ref = monthlyFeeRef(groupId, month)
    const isNew = !(await exists(ref))
    await setDoc(ref, { ...fields, month, ...(isNew ? { createdAt: Timestamp.now() } : {}) }, { merge: true })
  }

  return {
    async signInWithGoogle() {
      await signInWithPopup(auth, new GoogleAuthProvider())
    },
    signOut() {
      return firebaseSignOut(auth)
    },
    onUserChanged(callback) {
      return onAuthStateChanged(auth, (user) =>
        callback(
          user && { uid: user.uid, displayName: user.displayName, email: user.email, photoURL: user.photoURL },
        ),
      )
    },

    subscribeGroups(uid, onNext, onError) {
      // Hai truy vấn được Security Rules chứng minh: `ownerId == uid` và `roles.<uid> == 'viewer'`.
      const results: { owned?: { groups: Group[]; fromCache: boolean }; viewing?: { groups: Group[]; fromCache: boolean } } = {}
      let failed = false
      const emit = () => {
        const { owned, viewing } = results
        if (failed || !owned || !viewing) return
        const byId = new Map([...owned.groups, ...viewing.groups].map((group) => [group.id, group]))
        onNext([...byId.values()].sort((a, b) => a.createdAt - b.createdAt), owned.fromCache || viewing.fromCache)
      }
      const fail = (error: Error) => {
        if (failed) return
        failed = true
        onError?.(error)
      }
      const watch = (key: 'owned' | 'viewing', q: Query) =>
        onSnapshot(
          q,
          { includeMetadataChanges: true },
          (snap) => {
            results[key] = { groups: snap.docs.map(toGroup), fromCache: snap.metadata.fromCache }
            emit()
          },
          fail,
        )
      const unsubscribes = [
        watch('owned', query(collection(db, 'groups'), where('ownerId', '==', uid))),
        watch('viewing', query(collection(db, 'groups'), where(`roles.${uid}`, '==', 'viewer'))),
      ]
      return () => unsubscribes.forEach((unsubscribe) => unsubscribe())
    },
    createGroup({ name, opening, fundQr, myPlayerName }) {
      const ownerId = auth.currentUser?.uid
      if (!ownerId) throw new Error('Cần đăng nhập trước khi tạo Nhóm.')
      const ref = doc(collection(db, 'groups'))
      const createdAt = Timestamp.now()
      const batch = writeBatch(db)
      batch.set(ref, withoutUndefined({ name, ownerId, roles: {}, opening, fundQr, createdAt }))
      batch.set(doc(recordsRef(ref.id, 'players')), { name: myPlayerName, accountId: ownerId, createdAt })
      return { id: ref.id, committed: batch.commit() }
    },
    updateGroup(groupId, { fundQr, ...rest }) {
      const qr = fundQr === undefined ? {} : { fundQr: fundQr ?? deleteField() }
      return updateDoc(groupRef(groupId), { ...withoutUndefined(rest), ...qr })
    },
    deleteGroup(groupId) {
      return updateDoc(groupRef(groupId), { deletedAt: Timestamp.now() })
    },
    restoreGroup(groupId) {
      return updateDoc(groupRef(groupId), { deletedAt: deleteField() })
    },
    subscribeGroup(groupId, onNext, onError) {
      let group: Group | undefined
      const records: Partial<Record<RecordCollection, SourceRecord[]>> = {}
      let stopped = false

      const emit = () => {
        if (stopped || !group || RECORD_COLLECTIONS.some((name) => !records[name])) return
        onNext({
          group,
          data: {
            opening: group.opening,
            players: records.players as Player[],
            memberships: records.memberships as Membership[],
            monthlyFees: records.monthlyFees as MonthlyFee[],
            sessions: records.sessions as Session[],
            shuttlePurchases: records.shuttlePurchases as ShuttlePurchase[],
            otherTransactions: records.otherTransactions as OtherTransaction[],
            adjustments: records.adjustments as Adjustment[],
          },
        })
      }
      const fail = (error: Error) => {
        if (stopped) return
        stop()
        onError?.(error)
      }

      const unsubscribes = [
        onSnapshot(
          groupRef(groupId),
          (snap) => {
            if (!snap.exists()) return fail(new Error(`Không tìm thấy Nhóm ${groupId}.`))
            group = toGroup(snap)
            emit()
          },
          fail,
        ),
        ...RECORD_COLLECTIONS.map((name) =>
          onSnapshot(
            recordsRef(groupId, name),
            (snap) => {
              records[name] = snap.docs.map(RECORD_MAPPERS[name] ?? toRecord)
              emit()
            },
            fail,
          ),
        ),
      ]
      function stop() {
        stopped = true
        unsubscribes.forEach((unsubscribe) => unsubscribe())
      }
      return stop
    },

    subscribeMyInvitations(email, onNext, onError) {
      const q = query(collection(db, 'invitations'), where('email', '==', normalizeEmail(email)), where('status', '==', 'pending'))
      return onSnapshot(q, (snap) => onNext(snap.docs.map(toInvitation).sort(newestFirst)), onError)
    },
    subscribeGroupInvitations(groupId, inviterId, onNext, onError) {
      const q = query(
        collection(db, 'invitations'),
        where('groupId', '==', groupId),
        where('inviterId', '==', inviterId),
        where('status', '==', 'pending'),
      )
      return onSnapshot(q, (snap) => onNext(snap.docs.map(toInvitation).sort(newestFirst)), onError)
    },
    subscribeAnsweredInvitations(inviterId, onNext, onError) {
      // Cần chỉ mục ghép inviterId + status + respondedAt (firestore.indexes.json).
      const q = query(
        collection(db, 'invitations'),
        where('inviterId', '==', inviterId),
        where('status', 'in', ANSWERED_STATUSES),
        orderBy('respondedAt', 'desc'),
      )
      return onSnapshot(q, (snap) => onNext(snap.docs.map(toInvitation)), onError)
    },
    subscribeNotificationsReadAt(uid, onNext, onError) {
      return onSnapshot(
        doc(db, 'users', uid),
        (snap) => {
          const readAt = snap.get('notificationsReadAt')
          onNext(readAt instanceof Timestamp ? readAt.toMillis() : null)
        },
        onError,
      )
    },
    markNotificationsRead(uid, readAt) {
      return setDoc(doc(db, 'users', uid), { notificationsReadAt: Timestamp.fromMillis(readAt) }, { merge: true })
    },
    saveAccountEmail(uid, email) {
      return setDoc(doc(db, 'users', uid), { email: normalizeEmail(email) }, { merge: true })
    },
    waitForPendingWrites() {
      return waitForPendingWrites(db)
    },
    saveDevice(uid, token, userAgent) {
      return setDoc(doc(db, 'users', uid, 'devices', token), { createdAt: Timestamp.now(), userAgent: userAgent.slice(0, 300) })
    },
    subscribeGroupAccounts(groupId, onNext, onError) {
      return onSnapshot(
        collection(db, 'groups', groupId, 'accounts'),
        (snap) => onNext(snap.docs.map(toAccount).sort((a, b) => a.joinedAt - b.joinedAt)),
        onError,
      )
    },
    createInvitation({ groupId, groupName, inviterName, email, kind, playerId, playerName, playerNames }) {
      const inviterId = auth.currentUser?.uid
      if (!inviterId) throw new Error('Cần đăng nhập trước khi mời.')
      const ref = doc(collection(db, 'invitations'))
      const fields = withoutUndefined({
        groupId,
        groupName,
        inviterId,
        inviterName,
        email: normalizeEmail(email),
        kind,
        ...(kind === 'link' ? { playerId, playerName } : { playerNames }),
        status: 'pending',
        createdAt: Timestamp.now(),
      })
      return { id: ref.id, committed: setDoc(ref, fields) }
    },
    cancelInvitation(invitationId) {
      return updateDoc(doc(db, 'invitations', invitationId), { status: 'cancelled', respondedAt: Timestamp.now() })
    },
    declineInvitation(invitationId) {
      const responderId = auth.currentUser?.uid
      if (!responderId) return Promise.reject(new Error('Cần đăng nhập trước khi từ chối Lời mời.'))
      return updateDoc(doc(db, 'invitations', invitationId), { status: 'declined', respondedAt: Timestamp.now(), responderId })
    },
    acceptInvitation(invitation, newPlayer) {
      const user = auth.currentUser
      if (!user?.email) return Promise.reject(new Error('Cần đăng nhập trước khi đồng ý Lời mời.'))
      const now = Timestamp.now()
      const groupId = invitation.groupId
      const batch = writeBatch(db)
      let playerId: string
      let responderName: string
      if (invitation.kind === 'link') {
        if (!invitation.playerId) return Promise.reject(new Error('Lời mời Liên kết thiếu Người chơi.'))
        playerId = invitation.playerId
        responderName = invitation.playerName ?? ''
        batch.update(doc(recordsRef(groupId, 'players'), playerId), { accountId: user.uid })
      } else {
        if (!newPlayer) return Promise.reject(new Error('Cần tên để thêm vào Danh bạ.'))
        const ref = doc(recordsRef(groupId, 'players'))
        playerId = ref.id
        responderName = newPlayer.name
        batch.set(ref, withoutUndefined({ name: newPlayer.name, note: newPlayer.note, accountId: user.uid, createdAt: now }))
      }
      batch.update(doc(db, 'invitations', invitation.id), { status: 'accepted', respondedAt: now, responderId: user.uid, responderName })
      batch.update(groupRef(groupId), { [`roles.${user.uid}`]: 'viewer' })
      batch.set(doc(db, 'groups', groupId, 'accounts', user.uid), {
        email: normalizeEmail(user.email),
        playerId,
        invitationId: invitation.id,
        joinedAt: now,
      })
      return batch.commit()
    },
    async unlinkAccount(groupId, accountUid) {
      const me = auth.currentUser?.uid
      const snap = await getDoc(doc(db, 'groups', groupId, 'accounts', accountUid))
      if (!snap.exists()) throw new Error('Tài khoản này không còn trong Nhóm.')
      const account = toAccount(snap)
      const batch = writeBatch(db)
      batch.update(doc(db, 'invitations', account.invitationId), {
        status: accountUid === me ? 'unlinked' : 'removed',
        respondedAt: Timestamp.now(),
      })
      batch.update(groupRef(groupId), { [`roles.${accountUid}`]: deleteField() })
      batch.delete(snap.ref)
      // Người chơi có thể đã bị đổi Liên kết từ trước: chỉ bỏ khi vẫn Liên kết với Tài khoản này.
      const players = await getDocs(query(recordsRef(groupId, 'players'), where('accountId', '==', accountUid)))
      players.docs.forEach((player) => batch.update(player.ref, { accountId: deleteField() }))
      await batch.commit()
      return account.invitationId
    },

    players: recordStore<Player>('players'),
    memberships: recordStore<Membership>('memberships'),
    sessions: recordStore<Session>('sessions'),
    shuttlePurchases: recordStore<ShuttlePurchase>('shuttlePurchases'),
    otherTransactions: recordStore<OtherTransaction>('otherTransactions'),
    adjustments: recordStore<Adjustment>('adjustments'),

    setMonthlyFeeAmount(groupId, month, amount) {
      return writeMonthlyFee(groupId, month, { amount })
    },
    markMonthlyFeePaid(groupId, month, playerId, paidOn) {
      return writeMonthlyFee(groupId, month, { paidOn: { [playerId]: paidOn } })
    },
    async unmarkMonthlyFeePaid(groupId, month, playerId) {
      if (!(await exists(monthlyFeeRef(groupId, month)))) return
      await writeMonthlyFee(groupId, month, { paidOn: { [playerId]: deleteField() } })
    },
  }
}

/** Tài liệu có tồn tại không: xem bộ nhớ đệm trước (chạy được offline), rồi mới hỏi server. */
async function exists(ref: DocumentReference): Promise<boolean> {
  try {
    return (await getDocFromCache(ref)).exists()
  } catch {
    // Chưa có trong bộ nhớ đệm.
  }
  try {
    return (await getDoc(ref)).exists()
  } catch {
    return false
  }
}

function toMillis(value: unknown): CreatedAt {
  return value instanceof Timestamp ? value.toMillis() : 0
}

function toGroup(snap: DocumentSnapshot): Group {
  const data = snap.data()!
  const group: Group = {
    id: snap.id,
    name: data.name,
    ownerId: data.ownerId,
    roles: data.roles ?? {},
    opening: data.opening,
    createdAt: toMillis(data.createdAt),
  }
  if (typeof data.fundQr === 'string' && data.fundQr) group.fundQr = data.fundQr
  if (data.deletedAt instanceof Timestamp) group.deletedAt = data.deletedAt.toMillis()
  return group
}

function toInvitation(snap: DocumentSnapshot): Invitation {
  const data = snap.data()!
  const invitation: Invitation = {
    id: snap.id,
    groupId: data.groupId,
    groupName: data.groupName ?? '',
    inviterId: data.inviterId,
    inviterName: data.inviterName ?? '',
    email: data.email,
    kind: data.kind === 'link' ? 'link' : 'join',
    status: data.status,
    createdAt: toMillis(data.createdAt),
  }
  if (typeof data.playerId === 'string') invitation.playerId = data.playerId
  if (typeof data.playerName === 'string') invitation.playerName = data.playerName
  if (Array.isArray(data.playerNames)) invitation.playerNames = data.playerNames
  if (data.respondedAt instanceof Timestamp) invitation.respondedAt = data.respondedAt.toMillis()
  if (typeof data.responderId === 'string') invitation.responderId = data.responderId
  if (typeof data.responderName === 'string') invitation.responderName = data.responderName
  return invitation
}

function toAccount(snap: DocumentSnapshot): GroupAccount {
  const data = snap.data()!
  return { uid: snap.id, email: data.email, playerId: data.playerId, invitationId: data.invitationId, joinedAt: toMillis(data.joinedAt) }
}

function newestFirst(a: { createdAt: number }, b: { createdAt: number }): number {
  return b.createdAt - a.createdAt
}

function toRecord(snap: DocumentSnapshot): SourceRecord {
  const data = snap.data()!
  return { ...data, id: snap.id, createdAt: toMillis(data.createdAt) }
}

/**
 * Buổi chơi tạo trước khi có Giờ chơi thì chưa có trường `playTime`: đọc ra là 18:30–20:30. Giờ đó
 * chỉ được ghi thật xuống Firestore khi Buổi chơi được lưu lại (form gửi đủ mọi trường).
 */
function toSession(snap: DocumentSnapshot): Session {
  const record = toRecord(snap) as Session
  return { ...record, playTime: record.playTime ?? DEFAULT_PLAY_TIME }
}

/** Cách đọc riêng của một số subcollection; còn lại dùng `toRecord`. */
const RECORD_MAPPERS: Partial<Record<RecordCollection, (snap: DocumentSnapshot) => SourceRecord>> = {
  monthlyFees: toMonthlyFee,
  sessions: toSession,
}

function toMonthlyFee(snap: DocumentSnapshot): MonthlyFee {
  const data = snap.data()!
  return {
    id: snap.id,
    createdAt: toMillis(data.createdAt),
    month: data.month ?? snap.id,
    amount: data.amount ?? null,
    paidOn: data.paidOn ?? {},
  }
}

/** Bỏ `id`, `createdAt` lỡ có trong dữ liệu đầu vào (ví dụ UI truyền cả bản ghi để sửa). */
function withoutKeys(input: object): Record<string, unknown> {
  const { id: _id, createdAt: _createdAt, ...rest } = input as Record<string, unknown>
  return rest
}

/** Firestore không nhận `undefined`: bỏ các trường đó khi tạo mới. */
function withoutUndefined(input: object): Record<string, unknown> {
  return Object.fromEntries(Object.entries(input).filter(([, value]) => value !== undefined))
}

/** Khi sửa: trường `undefined` nghĩa là xoá trường đó khỏi tài liệu. */
function toUpdate(patch: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(patch).map(([key, value]) => [key, value === undefined ? deleteField() : value]))
}
