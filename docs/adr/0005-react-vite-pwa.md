# Giao diện dùng React + TypeScript, dựng bằng Vite và vite-plugin-pwa

App là một SPA React + TypeScript, dựng bằng Vite, cài được như PWA qua vite-plugin-pwa. Bộ icon trong `public/` đã được sinh theo quy ước của @vite-pwa/assets-generator. Module domain (ADR 0001) không phụ thuộc React, nên lựa chọn này chỉ ảnh hưởng lớp giao diện.

## Considered Options

- **Svelte / Vue**: nhẹ hơn nhưng không có lợi thế rõ ràng cho một app nhỏ một người dùng; React có hệ sinh thái và ví dụ Firebase phong phú nhất.
