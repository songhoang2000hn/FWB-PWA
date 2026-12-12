# FWB-PWA

Sổ quỹ cầu lông cho Thủ quỹ, dạng PWA cài lên điện thoại. Spec: issue #1. Thuật ngữ: `GLOSSARY.md`. Quyết định kiến trúc: `docs/adr/`. Quy ước giao diện: `docs/ui.md`.

## Công nghệ

- React + TypeScript, Vite, vite-plugin-pwa (ADR 0005).
- Firebase gói Spark: Auth (Google), Firestore, Hosting, không Cloud Functions (ADR 0001).
- Vitest cho unit test và test trên emulator (`@firebase/rules-unit-testing` cho Security Rules), Playwright cho E2E, oxlint cho lint.

## Cấu trúc

- `src/domain/` — module domain, TypeScript thuần. Mọi quy tắc tính tiền nằm ở đây. Lint chặn module này import Firebase, React hay code ngoài `src/domain`.
- `src/firebase.ts` — khởi tạo Firebase (Firestore có offline persistence), tự nối emulator khi `VITE_USE_EMULATORS=true`.
- `src/data/` — lớp dữ liệu: đăng nhập Google, đọc/ghi dữ liệu gốc của Nhóm trên Firestore, ánh xạ sang kiểu của module domain. Không tính toán gì.
- `src/ui/` — hệ thống giao diện theo prototype (nhánh `prototype/ui`): `theme.css` (token màu/khoảng cách/chữ, sáng/tối), thành phần dùng chung (nút, ô nhập, ô nhập tiền gõ nhanh nghìn đồng, ô chọn ngày, bottom sheet có animation mở/đóng qua `usePresence`, hộp xác nhận xoá, toast, danh sách dòng, header, avatar chữ viết tắt), nút quay lại về trang trước (`history.ts`, ADR 0008), định dạng tiền và ngày kiểu Việt Nam. Màn hình chỉ import từ `src/ui`. Quy ước giao diện (điều hướng, màu, chuyển động...) ở `docs/ui.md`.
- `src/app/` — nối app: người dùng đăng nhập, danh sách Nhóm, đường dẫn (`routes.ts`, router wouter), Nhóm mở lần cuối, hook `useGroupLedger` / `useCurrentGroup` (dữ liệu gốc + `deriveLedger` memo hoá).
- `src/screens/` — các màn hình: Đăng nhập, tạo/sửa Nhóm và Mở sổ, khung Nhóm (`GroupShell`, thanh tab), các tab.
- `e2e/` — test Playwright, chạy trên bản build thật và Firebase emulator. `e2e/support/` có tiện ích dùng chung: đăng nhập Google qua popup của Auth emulator, xoá sạch emulator, tạo nhanh Nhóm đã Mở sổ.
- `src/push/` — push Thông báo: gọi Worker sau mỗi lần ghi Lời mời (có hàng đợi khi mất mạng), bật thông báo trên máy, badge trên icon app. `public/push-sw.js` là phần service worker nhận push.
- `worker/` — Cloudflare Worker gửi push qua FCM (`package.json` riêng, ADR 0011).
- `firestore.rules` — Security Rules.

## Cần cài

- Node 22 trở lên.
- Java 21 trở lên cho Firestore emulator (firebase-tools sắp yêu cầu Java 25), ví dụ `brew install openjdk@21` rồi thêm `$(brew --prefix openjdk@21)/bin` vào `PATH`.
- Trình duyệt cho Playwright, cài một lần: `npx playwright install chromium`.

## Chạy

```sh
npm install

# Dev với Firebase thật: sao chép .env.example thành .env.local và điền cấu hình.
npm run dev

# Dev hoàn toàn ở máy với emulator (project demo-fwb, không cần tài khoản):
npm run dev:emulators   # terminal 1, UI emulator ở http://127.0.0.1:4000
npm run dev:e2e         # terminal 2, dùng cấu hình .env.e2e
```

## Kiểm tra

```sh
npm run typecheck
npm run lint
npm test               # Vitest, unit thuần, không cần emulator
npm run test:emulator  # tự bật emulator, chạy test Security Rules và lớp dữ liệu (src/**/*.emulator.test.ts)
npm run test:e2e       # tự bật emulator, chạy test emulator ở trên rồi build và chạy Playwright
npm run test:worker    # unit test và typecheck của Worker push (mock fetch, không cần mạng)
npm run build
```

## Deploy

```sh
npx firebase login
npm run deploy    # build rồi deploy Hosting và Security Rules lên fwb-console
```

## Push

Thông báo đẩy về máy qua một Cloudflare Worker gói Free và FCM, Firebase vẫn ở gói Spark (ADR 0011). Không bước nào tốn tiền.

```text
app ghi Lời mời (tạo, đồng ý, từ chối, tự Huỷ liên kết)
  → POST <Worker>/notify { invitationId } kèm Firebase ID token
Worker (worker/src)
  kiểm ID token theo khoá công khai của Google
  đọc Lời mời bằng Firestore REST (service account, JWT ký RS256 bằng WebCrypto)
  người gọi đúng vai? pending: người mời; accepted, declined, unlinked: người trả lời
  pushedStatus == trạng thái? → bỏ qua (không gửi trùng)
  câu chữ và badge tính bằng src/domain (giống trang Thông báo)
  FCM HTTP v1 tới mọi users/{uid}/devices; token hết hạn thì xoá
service worker (public/push-sw.js) hiện notification, đặt badge; bấm vào mở /notifications
```

- **Cài đặt lần đầu**: `bash scripts/setup-push.sh` (tài khoản Cloudflare, service account, VAPID, secret, deploy Worker, `.env.local`, `npm run deploy`, thử push).
- **Tắt**: để trống `VITE_PUSH_WORKER_URL` rồi build lại. App chạy như không có push.
- **Deploy lại Worker**: `cd worker && npx wrangler deploy`. Log: `npx wrangler tail`.
- **Thử Worker ở máy với emulator** (project `demo-*`, không gọi FCM thật):

  ```sh
  npm run dev:emulators   # terminal 1
  cd worker && npx wrangler dev --var FIREBASE_PROJECT_ID:demo-fwb --var FIRESTORE_EMULATOR_HOST:127.0.0.1:8080 \
    --var APP_ORIGIN:http://localhost:5173   # terminal 2
  ```

  Biến `FIRESTORE_EMULATOR_HOST` chỉ có tác dụng với project `demo-*`, nên không làm yếu Worker thật.
