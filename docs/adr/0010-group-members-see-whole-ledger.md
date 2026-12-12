# Mọi Tài khoản trong Nhóm xem được toàn bộ sổ

Người xem cần thấy Số dư, Công nợ, Phí tháng, Buổi chơi và Kho cầu của Nhóm. Theo ADR 0001, các con số này được tính ở client từ toàn bộ dữ liệu gốc của Nhóm. Security Rules chỉ cấp quyền đọc theo từng document, không theo con số tính ra, nên ai đọc được để tính Số dư thì cũng đọc được dữ liệu của mọi Người chơi.

Quyết định: sổ của Nhóm minh bạch toàn bộ với mọi Tài khoản vào được Nhóm (Thủ quỹ và Người xem). Người xem đọc mọi subcollection của Nhóm. UI chỉ đưa phần của chính mình (qua Liên kết) lên trước, không giấu phần của người khác. Riêng email của các Tài khoản thì chỉ Thủ quỹ thấy.

## Considered Options

- **Chỉ cho xem phần của mình, tính tóm tắt bằng Cloud Functions**: phải lên gói Blaze, trái với ADR 0001.
- **Client của Thủ quỹ ghi sẵn bản tóm tắt cho từng Người chơi**: số chỉ đúng sau lần Thủ quỹ mở app gần nhất, và dễ lệch khi sửa bản ghi cũ, đúng điều ADR 0001 muốn tránh.
