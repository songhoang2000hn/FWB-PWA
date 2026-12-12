// Cấu hình của Worker: `vars` trong wrangler.toml và secret đặt bằng `wrangler secret put`.
export interface Env {
  /** Project Firebase, ví dụ `fwb-console`. */
  FIREBASE_PROJECT_ID: string
  /** Các origin của app được gọi Worker (CORS), cách nhau bằng dấu phẩy. */
  APP_ORIGIN: string
  /** Secret: nguyên nội dung file khoá JSON của service account. */
  SERVICE_ACCOUNT_JSON?: string
  /**
   * Chỉ để thử ở máy (`wrangler dev`): `host:port` của Firestore emulator. Chỉ có hiệu lực khi project là `demo-*`
   * (project không có thật trên Google), nên đặt nhầm trên project thật cũng không làm yếu việc xác thực.
   */
  FIRESTORE_EMULATOR_HOST?: string
}

/**
 * Đang chạy với emulator: ID token của Auth emulator không có chữ ký, Firestore là emulator, không gọi FCM thật.
 * Chỉ bật được với project `demo-*`.
 */
export function usingEmulator(env: Env): boolean {
  return Boolean(env.FIRESTORE_EMULATOR_HOST) && env.FIREBASE_PROJECT_ID.startsWith('demo-')
}
