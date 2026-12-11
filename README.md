# FWB-PWA

Sổ quỹ cầu lông cho Thủ quỹ, dạng PWA cài lên điện thoại. Spec: issue #1. Thuật ngữ: `GLOSSARY.md`. Quyết định kiến trúc: `docs/adr/`.

## Công nghệ

- React + TypeScript, Vite, vite-plugin-pwa (ADR 0005).
- Firebase gói Spark: Auth (Google), Firestore, Hosting, không Cloud Functions (ADR 0001).
- Vitest cho unit test và test trên emulator (`@firebase/rules-unit-testing` cho Security Rules), Playwright cho E2E, oxlint cho lint.

## Cấu trúc

- `src/domain/` — module domain, TypeScript thuần. Mọi quy tắc tính tiền nằm ở đây. Lint chặn module này import Firebase, React hay code ngoài `src/domain`.
- `src/firebase.ts` — khởi tạo Firebase (Firestore có offline persistence), tự nối emulator khi `VITE_USE_EMULATORS=true`.
- `src/data/` — lớp dữ liệu: đăng nhập Google, đọc/ghi dữ liệu gốc của Nhóm trên Firestore, ánh xạ sang kiểu của module domain. Không tính toán gì.
- `e2e/` — test Playwright, chạy trên bản build thật và Firebase emulator.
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
npm run build
```

## Deploy

```sh
npx firebase login
npm run deploy    # build rồi deploy Hosting và Security Rules lên fwb-console
```
