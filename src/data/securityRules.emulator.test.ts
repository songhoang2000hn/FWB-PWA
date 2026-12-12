// Security Rules (firestore.rules) trên Firestore emulator: chủ Nhóm đọc/ghi Nhóm và mọi subcollection;
// Liên kết (`accountId` của Người chơi) chỉ gán được uid của chính chủ Nhóm; Người xem chỉ đọc; Lời mời,
// đồng ý Lời mời và Huỷ liên kết (issue #64); `users/{uid}` (mốc đọc Thông báo, issue #65); thiết bị nhận push,
// email của Tài khoản và `pushedStatus` của Lời mời (issue #66).
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import {
  Timestamp,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'
import rules from '../../firestore.rules?raw'

const opening = { date: '2026-01-01', balance: 1_000_000, shuttleCount: 24, shuttleValue: 480_000 }
const group = { name: 'Cầu lông tối thứ Ba', ownerId: 'chu', roles: {}, opening }
const player = { name: 'An', createdAt: 1 }

let env: RulesTestEnvironment

const asOwner = () => env.authenticatedContext('chu').firestore() as unknown as Firestore
const asOther = () => env.authenticatedContext('khac').firestore() as unknown as Firestore
const asGuest = () => env.unauthenticatedContext().firestore() as unknown as Firestore

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-fwb',
    firestore: { rules, host: '127.0.0.1', port: 8080 },
  })
})

afterAll(() => env.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore
    await setDoc(doc(db, 'groups/g1'), group)
    await setDoc(doc(db, 'groups/g1/players/p1'), player)
  })
})

describe('Security Rules — chủ Nhóm', () => {
  it('đọc và sửa được Nhóm của mình', async () => {
    const db = asOwner()
    await assertSucceeds(getDoc(doc(db, 'groups/g1')))
    await assertSucceeds(updateDoc(doc(db, 'groups/g1'), { name: 'Tên mới' }))
  })

  it('tạo được Nhóm với ownerId là chính mình', async () => {
    await assertSucceeds(setDoc(doc(asOwner(), 'groups/g2'), group))
  })

  it('đọc, tạo, sửa, xoá được bản ghi trong mọi subcollection của Nhóm mình', async () => {
    const db = asOwner()
    await assertSucceeds(getDoc(doc(db, 'groups/g1/players/p1')))
    await assertSucceeds(getDocs(collection(db, 'groups/g1/players')))
    for (const name of ['players', 'memberships', 'monthlyFees', 'sessions', 'shuttlePurchases', 'otherTransactions', 'adjustments']) {
      await assertSucceeds(setDoc(doc(db, `groups/g1/${name}/x`), { createdAt: 1 }))
      await assertSucceeds(updateDoc(doc(db, `groups/g1/${name}/x`), { createdAt: 2 }))
      await assertSucceeds(deleteDoc(doc(db, `groups/g1/${name}/x`)))
    }
  })

  it('truy vấn được danh sách Nhóm theo ownerId của mình', async () => {
    await assertSucceeds(getDocs(query(collection(asOwner(), 'groups'), where('ownerId', '==', 'chu'))))
  })

  it('không đổi được ownerId', async () => {
    await assertFails(updateDoc(doc(asOwner(), 'groups/g1'), { ownerId: 'khac' }))
  })

  it('không tạo được Nhóm cho người khác', async () => {
    await assertFails(setDoc(doc(asOwner(), 'groups/g3'), { ...group, ownerId: 'khac' }))
  })

  it('lưu, đổi, xoá được QR Quỹ (chuỗi dưới 1000 ký tự), kể cả khi tạo Nhóm', async () => {
    const db = asOwner()
    await assertSucceeds(updateDoc(doc(db, 'groups/g1'), { fundQr: '000201010211' }))
    await assertSucceeds(updateDoc(doc(db, 'groups/g1'), { fundQr: '0'.repeat(999) }))
    await assertSucceeds(updateDoc(doc(db, 'groups/g1'), { fundQr: deleteField() }))
    await assertSucceeds(setDoc(doc(db, 'groups/g4'), { ...group, fundQr: '000201010211' }))
  })

  it('không lưu được QR Quỹ quá dài, rỗng hoặc không phải chuỗi', async () => {
    const db = asOwner()
    await assertFails(updateDoc(doc(db, 'groups/g1'), { fundQr: '0'.repeat(1000) }))
    await assertFails(updateDoc(doc(db, 'groups/g1'), { fundQr: '' }))
    await assertFails(updateDoc(doc(db, 'groups/g1'), { fundQr: 123 }))
    await assertFails(updateDoc(doc(db, 'groups/g1'), { fundQr: { data: '000201' } }))
    await assertFails(setDoc(doc(db, 'groups/g5'), { ...group, fundQr: '0'.repeat(1000) }))
  })

  it('Xoá Nhóm (ghi deletedAt) rồi Khôi phục (xoá deletedAt) được; dữ liệu Nhóm vẫn đọc được', async () => {
    const db = asOwner()
    await assertSucceeds(updateDoc(doc(db, 'groups/g1'), { deletedAt: Timestamp.now() }))
    await assertSucceeds(getDoc(doc(db, 'groups/g1')))
    await assertSucceeds(getDoc(doc(db, 'groups/g1/players/p1')))
    await assertSucceeds(getDocs(query(collection(db, 'groups'), where('ownerId', '==', 'chu'))))
    await assertSucceeds(updateDoc(doc(db, 'groups/g1'), { deletedAt: deleteField() }))
  })

  it('deletedAt phải là thời điểm', async () => {
    const db = asOwner()
    await assertFails(updateDoc(doc(db, 'groups/g1'), { deletedAt: '2026-12-11' }))
    await assertFails(updateDoc(doc(db, 'groups/g1'), { deletedAt: true }))
    await assertFails(setDoc(doc(db, 'groups/g6'), { ...group, deletedAt: 1 }))
  })

  it('không ghi được vào subcollection lạ', async () => {
    await assertFails(setDoc(doc(asOwner(), 'groups/g1/balances/x'), { amount: 1 }))
  })
})

describe('Security Rules — Liên kết (accountId của Người chơi)', () => {
  it('chủ Nhóm gán accountId là uid của mình thì được, cả khi thêm mới lẫn khi sửa', async () => {
    const db = asOwner()
    await assertSucceeds(setDoc(doc(db, 'groups/g1/players/p2'), { name: 'Chủ', accountId: 'chu', createdAt: 1 }))
    await assertSucceeds(updateDoc(doc(db, 'groups/g1/players/p1'), { accountId: 'chu' }))
  })

  it('chủ Nhóm gán accountId là uid người khác thì bị chặn', async () => {
    const db = asOwner()
    await assertFails(setDoc(doc(db, 'groups/g1/players/p2'), { name: 'Bình', accountId: 'khac', createdAt: 1 }))
    await assertFails(updateDoc(doc(db, 'groups/g1/players/p1'), { accountId: 'khac' }))
  })

  it('chủ Nhóm sửa tên Người chơi đã Liên kết với Tài khoản khác thì giữ nguyên Liên kết được', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, 'groups/g1/players/p3'), { ...player, accountId: 'nguoi-xem' })
    })
    const db = asOwner()
    await assertSucceeds(updateDoc(doc(db, 'groups/g1/players/p3'), { name: 'An Nguyễn' }))
    await assertFails(updateDoc(doc(db, 'groups/g1/players/p3'), { accountId: 'khac' }))
  })

  it('tạo Nhóm kèm Người chơi của chủ Nhóm trong cùng một batch', async () => {
    const db = asOwner()
    const batch = writeBatch(db)
    batch.set(doc(db, 'groups/g7'), group)
    batch.set(doc(db, 'groups/g7/players/me'), { name: 'Chủ', accountId: 'chu', createdAt: 1 })
    await assertSucceeds(batch.commit())
  })

  it('không xoá được Người chơi đang Liên kết; chưa Liên kết thì xoá được', async () => {
    const db = asOwner()
    await assertSucceeds(updateDoc(doc(db, 'groups/g1/players/p1'), { accountId: 'chu' }))
    await assertFails(deleteDoc(doc(db, 'groups/g1/players/p1')))
    await assertSucceeds(setDoc(doc(db, 'groups/g1/players/p2'), player))
    await assertSucceeds(deleteDoc(doc(db, 'groups/g1/players/p2')))
  })

  it('người ngoài Nhóm không ghi được accountId, kể cả uid của chính mình', async () => {
    const db = asOther()
    await assertFails(updateDoc(doc(db, 'groups/g1/players/p1'), { accountId: 'khac' }))
    await assertFails(setDoc(doc(db, 'groups/g1/players/p2'), { name: 'Khác', accountId: 'khac', createdAt: 1 }))
    const batch = writeBatch(db)
    batch.set(doc(db, 'groups/g1/players/p2'), { name: 'Khác', accountId: 'khac', createdAt: 1 })
    await assertFails(batch.commit())
  })

  it('chưa đăng nhập thì không ghi được Người chơi', async () => {
    await assertFails(setDoc(doc(asGuest(), 'groups/g1/players/p2'), { name: 'Khách', accountId: 'chu', createdAt: 1 }))
  })
})

describe('Security Rules — người dùng khác', () => {
  it('không đọc được Nhóm, kể cả qua truy vấn', async () => {
    const db = asOther()
    await assertFails(getDoc(doc(db, 'groups/g1')))
    await assertFails(getDocs(query(collection(db, 'groups'), where('ownerId', '==', 'chu'))))
    await assertFails(getDocs(collection(db, 'groups')))
  })

  it('không sửa, xoá hay chiếm được Nhóm', async () => {
    const db = asOther()
    await assertFails(updateDoc(doc(db, 'groups/g1'), { name: 'Của tôi' }))
    await assertFails(updateDoc(doc(db, 'groups/g1'), { ownerId: 'khac' }))
    await assertFails(setDoc(doc(db, 'groups/g1'), { ...group, ownerId: 'khac' }))
    await assertFails(deleteDoc(doc(db, 'groups/g1')))
  })

  it('không đọc, ghi hay xoá được subcollection của Nhóm người khác', async () => {
    const db = asOther()
    await assertFails(getDoc(doc(db, 'groups/g1/players/p1')))
    await assertFails(getDocs(collection(db, 'groups/g1/players')))
    await assertFails(setDoc(doc(db, 'groups/g1/players/p2'), player))
    await assertFails(updateDoc(doc(db, 'groups/g1/players/p1'), { name: 'Bình' }))
    await assertFails(deleteDoc(doc(db, 'groups/g1/players/p1')))
  })
})

describe('Security Rules — chưa đăng nhập', () => {
  it('không đọc hay ghi được gì', async () => {
    const db = asGuest()
    await assertFails(getDoc(doc(db, 'groups/g1')))
    await assertFails(getDocs(collection(db, 'groups')))
    await assertFails(setDoc(doc(db, 'groups/g4'), group))
    await assertFails(getDoc(doc(db, 'groups/g1/players/p1')))
    await assertFails(setDoc(doc(db, 'groups/g1/players/p2'), player))
    await assertFails(deleteDoc(doc(db, 'groups/g1/players/p1')))
  })
})

// ---------- Người xem, Lời mời, Huỷ liên kết (issue #64) ----------

const asViewer = () => env.authenticatedContext('xem', { email: 'xem@gmail.com', email_verified: true }).firestore() as unknown as Firestore
const asInvitee = (email = 'moi@gmail.com', emailVerified = true) =>
  env.authenticatedContext('moi', { email, email_verified: emailVerified }).firestore() as unknown as Firestore

const pendingLink = {
  groupId: 'g2',
  groupName: 'Nhóm có Người xem',
  inviterId: 'chu',
  inviterName: 'Tuấn',
  email: 'moi@gmail.com',
  kind: 'link',
  playerId: 'binh',
  playerName: 'Bình',
  status: 'pending',
  createdAt: Timestamp.now(),
}
const pendingJoin = { ...pendingLink, kind: 'join', playerId: null, playerName: null, playerNames: ['An', 'Bình'] }

/** Nhóm g2: chủ "chu", Người xem "xem" (Liên kết với An), Bình chưa Liên kết; hai Lời mời đang chờ moi@gmail.com. */
async function seedViewerGroup(extra: (db: Firestore) => Promise<void> = async () => {}) {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore() as unknown as Firestore
    await setDoc(doc(db, 'groups/g2'), { ...group, name: 'Nhóm có Người xem', roles: { xem: 'viewer' } })
    await setDoc(doc(db, 'groups/g2/players/an'), { name: 'An', accountId: 'xem', createdAt: 1 })
    await setDoc(doc(db, 'groups/g2/players/binh'), { name: 'Bình', createdAt: 1 })
    await setDoc(doc(db, 'groups/g2/sessions/s1'), { date: '2026-01-02', createdAt: 1 })
    await setDoc(doc(db, 'groups/g2/accounts/xem'), { email: 'xem@gmail.com', playerId: 'an', invitationId: 'da-vao', joinedAt: 1 })
    await setDoc(doc(db, 'invitations/da-vao'), { ...pendingLink, email: 'xem@gmail.com', playerId: 'an', status: 'accepted', responderId: 'xem' })
    await setDoc(doc(db, 'invitations/lien-ket'), pendingLink)
    await setDoc(doc(db, 'invitations/vao-nhom'), pendingJoin)
    await extra(db)
  })
}

/** Batch đồng ý Lời mời Liên kết `invitationId` với Người chơi `playerId`, như app ghi. */
function acceptLink(db: Firestore, invitationId = 'lien-ket', playerId = 'binh', email = 'moi@gmail.com') {
  const batch = writeBatch(db)
  batch.update(doc(db, `invitations/${invitationId}`), { status: 'accepted', respondedAt: Timestamp.now(), responderId: 'moi', responderName: 'Bình' })
  batch.update(doc(db, 'groups/g2'), { 'roles.moi': 'viewer' })
  batch.set(doc(db, 'groups/g2/accounts/moi'), { email, playerId, invitationId, joinedAt: Timestamp.now() })
  batch.update(doc(db, `groups/g2/players/${playerId}`), { accountId: 'moi' })
  return batch.commit()
}

/** Batch đồng ý Lời mời vào Nhóm: tạo Người chơi mới `newId` mang accountId của mình. */
function acceptJoin(db: Firestore, invitationId = 'vao-nhom', newId = 'moi-p') {
  const batch = writeBatch(db)
  batch.update(doc(db, `invitations/${invitationId}`), { status: 'accepted', respondedAt: Timestamp.now(), responderId: 'moi', responderName: 'Mới' })
  batch.update(doc(db, 'groups/g2'), { 'roles.moi': 'viewer' })
  batch.set(doc(db, 'groups/g2/accounts/moi'), { email: 'moi@gmail.com', playerId: newId, invitationId, joinedAt: Timestamp.now() })
  batch.set(doc(db, `groups/g2/players/${newId}`), { name: 'Mới', accountId: 'moi', createdAt: Timestamp.now() })
  return batch.commit()
}

/** Batch Huỷ liên kết Người xem `who` (Liên kết với `playerId`, đồng ý Lời mời `invitationId`). */
function unlink(db: Firestore, who: string, playerId: string, invitationId: string, status: 'unlinked' | 'removed') {
  const batch = writeBatch(db)
  batch.update(doc(db, `invitations/${invitationId}`), { status, respondedAt: Timestamp.now() })
  batch.update(doc(db, 'groups/g2'), { [`roles.${who}`]: deleteField() })
  batch.delete(doc(db, `groups/g2/accounts/${who}`))
  batch.update(doc(db, `groups/g2/players/${playerId}`), { accountId: deleteField() })
  return batch.commit()
}

describe('Security Rules — Người xem', () => {
  beforeEach(() => seedViewerGroup())

  it('đọc được Nhóm và mọi subcollection sổ, kể cả qua truy vấn roles.<uid>', async () => {
    const db = asViewer()
    await assertSucceeds(getDoc(doc(db, 'groups/g2')))
    await assertSucceeds(getDocs(query(collection(db, 'groups'), where('roles.xem', '==', 'viewer'))))
    await assertSucceeds(getDocs(collection(db, 'groups/g2/players')))
    for (const name of ['memberships', 'monthlyFees', 'sessions', 'shuttlePurchases', 'otherTransactions', 'adjustments']) {
      await assertSucceeds(getDocs(collection(db, `groups/g2/${name}`)))
    }
  })

  it('không ghi được gì vào sổ', async () => {
    const db = asViewer()
    await assertFails(updateDoc(doc(db, 'groups/g2'), { name: 'Đổi tên' }))
    await assertFails(updateDoc(doc(db, 'groups/g2'), { deletedAt: Timestamp.now() }))
    await assertFails(updateDoc(doc(db, 'groups/g2/players/binh'), { name: 'Bình 2' }))
    await assertFails(updateDoc(doc(db, 'groups/g2/players/an'), { name: 'An 2' }))
    await assertFails(setDoc(doc(db, 'groups/g2/players/moi'), { name: 'Mới', createdAt: 1 }))
    await assertFails(deleteDoc(doc(db, 'groups/g2/players/binh')))
    for (const name of ['memberships', 'monthlyFees', 'sessions', 'shuttlePurchases', 'otherTransactions', 'adjustments']) {
      await assertFails(setDoc(doc(db, `groups/g2/${name}/x`), { createdAt: 1 }))
    }
    await assertFails(updateDoc(doc(db, 'groups/g2/sessions/s1'), { date: '2026-01-03' }))
    await assertFails(deleteDoc(doc(db, 'groups/g2/sessions/s1')))
    await assertFails(setDoc(doc(db, 'invitations/x'), { ...pendingLink, inviterId: 'xem' }))
    // Không tự thêm người khác làm Người xem.
    await assertFails(updateDoc(doc(db, 'groups/g2'), { 'roles.ban': 'viewer' }))
  })

  it('không đọc được email (accounts) của người khác, đọc được của mình', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, 'groups/g2/accounts/khac'), { email: 'khac@gmail.com', playerId: 'binh', invitationId: 'x', joinedAt: 1 })
    })
    const db = asViewer()
    await assertSucceeds(getDoc(doc(db, 'groups/g2/accounts/xem')))
    await assertFails(getDoc(doc(db, 'groups/g2/accounts/khac')))
    await assertFails(getDocs(collection(db, 'groups/g2/accounts')))
  })

  it('người ngoài (kể cả người đang có Lời mời chờ) không đọc được Nhóm', async () => {
    for (const db of [asOther(), asInvitee()]) {
      await assertFails(getDoc(doc(db, 'groups/g2')))
      await assertFails(getDocs(collection(db, 'groups/g2/players')))
      await assertFails(getDocs(query(collection(db, 'groups'), where('roles.xem', '==', 'viewer'))))
    }
  })

  it('chủ Nhóm đọc được email mọi Người xem; không tự thêm Người xem được', async () => {
    const db = asOwner()
    await assertSucceeds(getDocs(collection(db, 'groups/g2/accounts')))
    await assertFails(updateDoc(doc(db, 'groups/g2'), { 'roles.ban': 'viewer' }))
    await assertFails(setDoc(doc(db, 'groups/g2/accounts/ban'), { email: 'ban@gmail.com', playerId: 'binh', invitationId: 'lien-ket', joinedAt: 1 }))
    await assertFails(setDoc(doc(db, 'groups/g3'), { ...group, roles: { ban: 'viewer' } }))
  })
})

describe('Security Rules — Lời mời', () => {
  beforeEach(() => seedViewerGroup())

  it('chủ Nhóm tạo, đọc (truy vấn theo inviterId) và huỷ Lời mời của Nhóm mình', async () => {
    const db = asOwner()
    await assertSucceeds(setDoc(doc(db, 'invitations/moi-tao'), { ...pendingLink, email: 'khac@gmail.com' }))
    await assertSucceeds(getDocs(query(collection(db, 'invitations'), where('groupId', '==', 'g2'), where('inviterId', '==', 'chu'))))
    await assertSucceeds(updateDoc(doc(db, 'invitations/moi-tao'), { status: 'cancelled', respondedAt: Timestamp.now() }))
  })

  it('không mời vào Nhóm người khác, không ghi email viết hoa, không tạo Lời mời đã đồng ý', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, 'groups/g9'), { ...group, ownerId: 'khac' })
    })
    const db = asOwner()
    await assertFails(setDoc(doc(db, 'invitations/a'), { ...pendingLink, groupId: 'g9' }))
    await assertFails(setDoc(doc(db, 'invitations/b'), { ...pendingLink, email: 'Moi@gmail.com' }))
    await assertFails(setDoc(doc(db, 'invitations/c'), { ...pendingLink, status: 'accepted' }))
    await assertFails(setDoc(doc(asViewer(), 'invitations/d'), { ...pendingLink, inviterId: 'xem' }))
  })

  it('người được mời đọc được Lời mời của mình (truy vấn theo email), người khác thì không', async () => {
    await assertSucceeds(getDoc(doc(asInvitee(), 'invitations/lien-ket')))
    await assertSucceeds(getDocs(query(collection(asInvitee(), 'invitations'), where('email', '==', 'moi@gmail.com'), where('status', '==', 'pending'))))
    await assertFails(getDoc(doc(asOther(), 'invitations/lien-ket')))
    await assertFails(getDocs(query(collection(asOther(), 'invitations'), where('email', '==', 'moi@gmail.com'))))
    // Email chưa xác minh thì không đọc được.
    await assertFails(getDoc(doc(asInvitee('moi@gmail.com', false), 'invitations/lien-ket')))
  })

  it('người được mời từ chối được; người khác và chủ Nhóm thì không chuyển được sang declined', async () => {
    await assertFails(updateDoc(doc(asOther(), 'invitations/lien-ket'), { status: 'declined' }))
    await assertFails(updateDoc(doc(asOwner(), 'invitations/lien-ket'), { status: 'declined' }))
    await assertSucceeds(updateDoc(doc(asInvitee(), 'invitations/lien-ket'), { status: 'declined', respondedAt: Timestamp.now() }))
  })

  it('người được mời không tự chuyển sang accepted nếu không vào Nhóm cùng batch', async () => {
    await assertFails(updateDoc(doc(asInvitee(), 'invitations/lien-ket'), { status: 'accepted', responderId: 'moi' }))
  })
})

describe('Security Rules — đồng ý Lời mời', () => {
  beforeEach(() => seedViewerGroup())

  it('Lời mời Liên kết: một batch vào Nhóm và Liên kết với đúng Người chơi', async () => {
    const db = asInvitee()
    await assertSucceeds(acceptLink(db))
    await assertSucceeds(getDocs(collection(db, 'groups/g2/players')))
  })

  it('Lời mời vào Nhóm: một batch vào Nhóm và tạo Người chơi mới mang accountId của mình', async () => {
    await assertSucceeds(acceptJoin(asInvitee()))
  })

  it('sai email thì bị chặn', async () => {
    await assertFails(acceptLink(asInvitee('khac@gmail.com')))
    await assertFails(acceptLink(asInvitee('moi@gmail.com', false)))
    await assertFails(acceptLink(asInvitee(), 'lien-ket', 'binh', 'khac@gmail.com'))
  })

  it('sai Người chơi thì bị chặn (Người chơi khác, hoặc Người chơi đã Liên kết)', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, 'groups/g2/players/cuong'), { name: 'Cường', createdAt: 1 })
    })
    await assertFails(acceptLink(asInvitee(), 'lien-ket', 'cuong'))
    await assertFails(acceptLink(asInvitee(), 'lien-ket', 'an'))
    // Lời mời Liên kết không dùng để tạo Người chơi mới.
    await assertFails(acceptJoin(asInvitee(), 'lien-ket'))
  })

  it('Lời mời không còn pending thì bị chặn', async () => {
    for (const status of ['declined', 'cancelled', 'accepted', 'removed']) {
      await env.withSecurityRulesDisabled(async (context) => {
        await updateDoc(doc(context.firestore() as unknown as Firestore, 'invitations/lien-ket'), { status })
      })
      await assertFails(acceptLink(asInvitee()))
    }
  })

  it('Lời mời của Nhóm khác thì không dùng để vào Nhóm này', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore() as unknown as Firestore, 'invitations/nhom-khac'), { ...pendingLink, groupId: 'g1' })
    })
    await assertFails(acceptLink(asInvitee(), 'nhom-khac'))
  })

  it('không tự thêm mình vào roles nếu không có Lời mời', async () => {
    await assertFails(updateDoc(doc(asInvitee(), 'groups/g2'), { 'roles.moi': 'viewer' }))
    await assertFails(updateDoc(doc(asOther(), 'groups/g2'), { 'roles.khac': 'viewer' }))
  })
})

describe('Security Rules — Huỷ liên kết', () => {
  beforeEach(() =>
    seedViewerGroup(async (db) => {
      // Người xem thứ hai: "ban" Liên kết với Bình.
      await updateDoc(doc(db, 'groups/g2'), { 'roles.ban': 'viewer' })
      await updateDoc(doc(db, 'groups/g2/players/binh'), { accountId: 'ban' })
      await setDoc(doc(db, 'groups/g2/accounts/ban'), { email: 'ban@gmail.com', playerId: 'binh', invitationId: 'ban-vao', joinedAt: 1 })
      await setDoc(doc(db, 'invitations/ban-vao'), { ...pendingLink, email: 'ban@gmail.com', status: 'accepted', responderId: 'ban' })
    }),
  )

  it('Người xem tự Huỷ liên kết được, sau đó không đọc được Nhóm', async () => {
    const db = asViewer()
    await assertSucceeds(unlink(db, 'xem', 'an', 'da-vao', 'unlinked'))
    await assertFails(getDoc(doc(db, 'groups/g2')))
    await assertFails(getDocs(collection(db, 'groups/g2/players')))
  })

  it('Người xem không gỡ được Liên kết của người khác', async () => {
    const db = asViewer()
    await assertFails(unlink(db, 'ban', 'binh', 'ban-vao', 'unlinked'))
    await assertFails(updateDoc(doc(db, 'groups/g2'), { 'roles.ban': deleteField() }))
    await assertFails(deleteDoc(doc(db, 'groups/g2/accounts/ban')))
    await assertFails(updateDoc(doc(db, 'groups/g2/players/binh'), { accountId: deleteField() }))
    await assertFails(updateDoc(doc(db, 'invitations/ban-vao'), { status: 'unlinked' }))
  })

  it('chủ Nhóm Huỷ liên kết được bất kỳ Người xem nào', async () => {
    await assertSucceeds(unlink(asOwner(), 'ban', 'binh', 'ban-vao', 'removed'))
    await assertSucceeds(unlink(asOwner(), 'xem', 'an', 'da-vao', 'removed'))
  })
})

// ---------- Thông báo (issue #65) ----------

describe('Security Rules — Thông báo', () => {
  beforeEach(() =>
    seedViewerGroup(async (db) => {
      await setDoc(doc(db, 'users/khac'), { notificationsReadAt: Timestamp.now() })
    }),
  )

  it('chỉ chính Tài khoản đọc và ghi được users/{uid} của mình', async () => {
    const db = asOwner()
    await assertSucceeds(setDoc(doc(db, 'users/chu'), { notificationsReadAt: Timestamp.now() }, { merge: true }))
    await assertSucceeds(getDoc(doc(db, 'users/chu')))
    await assertFails(setDoc(doc(db, 'users/chu'), { notificationsReadAt: 'hôm nay' }))
  })

  it('không đọc hay ghi được users của người khác, kể cả khi chưa đăng nhập', async () => {
    for (const db of [asOwner(), asViewer(), asGuest()]) {
      await assertFails(getDoc(doc(db, 'users/khac')))
      await assertFails(setDoc(doc(db, 'users/khac'), { notificationsReadAt: Timestamp.now() }))
      await assertFails(updateDoc(doc(db, 'users/khac'), { notificationsReadAt: Timestamp.now() }))
      await assertFails(deleteDoc(doc(db, 'users/khac')))
      await assertFails(getDocs(collection(db, 'users')))
    }
  })

  it('người mời truy vấn được Lời mời mình gửi đã được trả lời; người khác thì không', async () => {
    const answered = (db: Firestore, inviterId: string) =>
      getDocs(
        query(
          collection(db, 'invitations'),
          where('inviterId', '==', inviterId),
          where('status', 'in', ['accepted', 'declined', 'unlinked']),
          orderBy('respondedAt', 'desc'),
        ),
      )
    await assertSucceeds(answered(asOwner(), 'chu'))
    await assertFails(answered(asViewer(), 'chu'))
    await assertFails(answered(asOther(), 'chu'))
  })
})

// ---------- Push (issue #66) ----------

describe('Security Rules — push', () => {
  beforeEach(() =>
    seedViewerGroup(async (db) => {
      await setDoc(doc(db, 'users/khac/devices/tok-khac'), { createdAt: Timestamp.now(), userAgent: 'Android' })
    }),
  )

  const device = () => ({ createdAt: Timestamp.now(), userAgent: 'Mozilla/5.0' })

  it('chính Tài khoản thêm, đọc, xoá được thiết bị của mình', async () => {
    const db = asInvitee()
    await assertSucceeds(setDoc(doc(db, 'users/moi/devices/tok:moi-1'), device()))
    await assertSucceeds(getDocs(collection(db, 'users/moi/devices')))
    await assertSucceeds(deleteDoc(doc(db, 'users/moi/devices/tok:moi-1')))
  })

  it('thiết bị phải có createdAt là thời điểm, không thêm trường lạ', async () => {
    const db = asInvitee()
    await assertFails(setDoc(doc(db, 'users/moi/devices/a'), { createdAt: 'hôm nay' }))
    await assertFails(setDoc(doc(db, 'users/moi/devices/b'), { ...device(), uid: 'khac' }))
  })

  it('không đọc, ghi, xoá được thiết bị của người khác, kể cả khi chưa đăng nhập', async () => {
    for (const db of [asOwner(), asInvitee(), asGuest()]) {
      await assertFails(getDoc(doc(db, 'users/khac/devices/tok-khac')))
      await assertFails(getDocs(collection(db, 'users/khac/devices')))
      await assertFails(setDoc(doc(db, 'users/khac/devices/tok-moi'), device()))
      await assertFails(setDoc(doc(db, 'users/khac/devices/tok-khac'), device()))
      await assertFails(deleteDoc(doc(db, 'users/khac/devices/tok-khac')))
    }
  })

  it('email của Tài khoản chỉ ghi được đúng email đã xác minh của mình, viết thường', async () => {
    await assertSucceeds(setDoc(doc(asInvitee(), 'users/moi'), { email: 'moi@gmail.com' }, { merge: true }))
    await assertFails(setDoc(doc(asInvitee(), 'users/moi'), { email: 'khac@gmail.com' }, { merge: true }))
    await assertFails(setDoc(doc(asInvitee('Moi@Gmail.com'), 'users/moi'), { email: 'Moi@Gmail.com' }, { merge: true }))
    await assertFails(setDoc(doc(asInvitee('moi@gmail.com', false), 'users/moi'), { email: 'moi@gmail.com' }, { merge: true }))
    await assertFails(setDoc(doc(asInvitee(), 'users/moi'), { email: 'moi@gmail.com', role: 'admin' }))
  })

  it('client không tạo được Lời mời có pushedStatus', async () => {
    await assertFails(setDoc(doc(asOwner(), 'invitations/moi-tao'), { ...pendingLink, email: 'khac@gmail.com', pushedStatus: 'pending' }))
  })

  it('người mời và người được mời không sửa được pushedStatus, kể cả kèm thao tác hợp lệ', async () => {
    await assertFails(updateDoc(doc(asOwner(), 'invitations/lien-ket'), { pushedStatus: 'pending' }))
    await assertFails(updateDoc(doc(asOwner(), 'invitations/lien-ket'), { status: 'cancelled', respondedAt: Timestamp.now(), pushedStatus: 'cancelled' }))
    await assertFails(updateDoc(doc(asInvitee(), 'invitations/lien-ket'), { pushedStatus: 'declined' }))
    await assertFails(
      updateDoc(doc(asInvitee(), 'invitations/lien-ket'), { status: 'declined', respondedAt: Timestamp.now(), pushedStatus: 'declined' }),
    )
  })

  it('Lời mời đã có pushedStatus (Worker ghi) vẫn trả lời được bình thường', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await updateDoc(doc(context.firestore() as unknown as Firestore, 'invitations/lien-ket'), { pushedStatus: 'pending' })
    })
    await assertSucceeds(updateDoc(doc(asInvitee(), 'invitations/lien-ket'), { status: 'declined', respondedAt: Timestamp.now(), responderId: 'moi' }))
  })

  it('từ chối thì responderId (nếu ghi) phải là chính mình', async () => {
    await assertFails(updateDoc(doc(asInvitee(), 'invitations/lien-ket'), { status: 'declined', respondedAt: Timestamp.now(), responderId: 'chu' }))
    await assertSucceeds(updateDoc(doc(asInvitee(), 'invitations/vao-nhom'), { status: 'declined', respondedAt: Timestamp.now(), responderId: 'moi' }))
  })
})
