// Lớp dữ liệu: ánh xạ Firestore ⇄ kiểu dữ liệu gốc của module domain (spec #1, ADR 0001).
// Không tính toán gì ở đây: Số dư, Kho cầu, Giá bình quân, Phần chia, Công nợ không bao giờ được lưu.
//
// Cấu trúc Firestore:
//   groups/{groupId}                 { name, ownerId, roles, opening, fundQr?, createdAt, deletedAt? }
//   groups/{groupId}/players/{id}    Người chơi { name, note?, accountId?, createdAt }
//   groups/{groupId}/memberships/{id}, monthlyFees/{YYYY-MM}, sessions/{id},
//   shuttlePurchases/{id}, otherTransactions/{id}, adjustments/{id}
// `createdAt` lưu dạng Timestamp, đọc ra thành mili giây; do client gán khi tạo, không đổi khi sửa.
// `deletedAt` (Xoá Nhóm, xoá mềm) cũng lưu dạng Timestamp do client gán; Khôi phục thì xoá trường này.
// `accountId` của Người chơi là uid của Tài khoản Liên kết với người đó (GLOSSARY: Liên kết). Trong một Nhóm,
// mỗi uid Liên kết với nhiều nhất một Người chơi: Security Rules không truy vấn được nên app giữ điều này
// (chỉ cho Liên kết khi Tài khoản chưa có Người chơi nào, xem `linkedPlayer`). Tạo Nhóm thì ghi luôn Người chơi
// của Thủ quỹ (là Khách, không có Kỳ thành viên) trong cùng batch với tài liệu Nhóm.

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
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type DocumentReference,
  type DocumentSnapshot,
  type Firestore,
  type Unsubscribe,
} from 'firebase/firestore'
import { DEFAULT_PLAY_TIME } from '../domain'
import type {
  Adjustment,
  CreatedAt,
  GroupData,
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
   * Theo dõi danh sách Nhóm mà `ownerId` là chủ (gồm cả Nhóm đã xoá), sắp theo thời điểm tạo. `fromCache`
   * là danh sách chỉ đọc từ bộ nhớ đệm, có thể thiếu Nhóm (ví dụ mới chỉ có Nhóm vừa mở); khi server trả
   * lời thì phát lại với `fromCache: false`, kể cả khi danh sách không đổi.
   */
  subscribeGroups(
    ownerId: string,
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

    subscribeGroups(ownerId, onNext, onError) {
      const q = query(collection(db, 'groups'), where('ownerId', '==', ownerId))
      return onSnapshot(
        q,
        { includeMetadataChanges: true },
        (snap) => onNext(snap.docs.map(toGroup).sort((a, b) => a.createdAt - b.createdAt), snap.metadata.fromCache),
        onError,
      )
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
  const group: Group = { id: snap.id, name: data.name, ownerId: data.ownerId, opening: data.opening, createdAt: toMillis(data.createdAt) }
  if (typeof data.fundQr === 'string' && data.fundQr) group.fundQr = data.fundQr
  if (data.deletedAt instanceof Timestamp) group.deletedAt = data.deletedAt.toMillis()
  return group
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
