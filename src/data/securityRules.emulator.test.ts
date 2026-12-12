// Security Rules (firestore.rules) trên Firestore emulator: chỉ chủ Nhóm đọc/ghi Nhóm và mọi subcollection;
// Liên kết (`accountId` của Người chơi) chỉ gán được uid của chính chủ Nhóm.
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
