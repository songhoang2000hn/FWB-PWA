// Điểm vào của lớp dữ liệu cho UI: `dataLayer` dùng Firebase của app (src/firebase.ts).
import { auth, db } from '../firebase'
import { createDataLayer } from './dataLayer'

export { createDataLayer } from './dataLayer'
export type * from './dataLayer'

/** Lớp dữ liệu của app: đăng nhập, Nhóm và mọi bản ghi gốc. */
export const dataLayer = createDataLayer(db, auth)
