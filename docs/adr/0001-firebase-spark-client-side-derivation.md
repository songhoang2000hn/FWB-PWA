# Firebase gói Spark, mọi con số tính ở client

App chỉ được dùng gói miễn phí Spark của Firebase (project `fwb-console`): Auth (Google), Firestore, Hosting, không có Cloud Functions. Vì vậy Firestore chỉ lưu dữ liệu gốc (Buổi chơi, Phí tháng, Lần nhập cầu, Giao dịch khác, Điều chỉnh, Mở sổ), còn Số dư, Kho cầu, Giá bình quân, Phần chia và Công nợ luôn được tính lại ở client từ dữ liệu gốc của Nhóm, không lưu sẵn. Một Nhóm chỉ sinh vài trăm bản ghi mỗi năm, nên đọc hết rồi tính là đủ nhanh. Cách này cũng giúp việc sửa hoặc xoá bản ghi cũ không bao giờ làm lệch các con số tổng.

## Considered Options

- **Lưu sẵn số dư/tồn kho và cập nhật bằng Cloud Functions hoặc transaction**: bị loại vì Functions cần gói Blaze, và lưu sẵn thì dễ lệch khi sửa bản ghi cũ.

## Consequences

- Toàn bộ quy tắc tính tiền nằm trong một module domain thuần TypeScript, test được mà không cần Firebase.
- Dữ liệu được đặt dưới `groups/{groupId}`, có `ownerId` và `roles`; Security Rules chỉ cho chủ Nhóm đọc và ghi. `roles` để sẵn cho người xem sau này.
