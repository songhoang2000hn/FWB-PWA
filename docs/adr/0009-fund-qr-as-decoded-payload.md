# QR Quỹ lưu dạng chuỗi đã giải mã, không lưu ảnh

Thủ quỹ tải lên ảnh QR chuyển khoản của Nhóm (VietQR/EMVCo, ví dụ mã "Quỹ nhóm" của MoMo). Gói Spark (ADR 0001) không dùng được Firebase Storage, nên không có chỗ lưu file ảnh.

Quyết định: app giải mã ảnh ngay trên máy (thư viện đọc QR ở client) và chỉ lưu chuỗi thanh toán (khoảng 200 ký tự) vào document Nhóm. Khi hiển thị, app vẽ lại QR đen trắng từ chuỗi đó, không có logo. Ảnh không giải mã được, hoặc giải mã ra chuỗi không phải mã thanh toán (không bắt đầu bằng `000201`), thì bị từ chối và không lưu gì.

## Considered Options

- **Nén ảnh rồi lưu data URL vào Firestore** (document riêng để danh sách Nhóm không phải tải ảnh): luôn nhận được mọi ảnh, nhưng tốn khoảng 100 KB mỗi Nhóm, ảnh chụp màn hình có thể bị mờ khi nén, và phải đọc thêm một document.
- **Firebase Storage**: phải chuyển sang gói Blaze, trái với ADR 0001.

## Consequences

- QR luôn nét ở mọi kích cỡ, và đọc danh sách Nhóm cũng lấy luôn QR mà không phải đọc thêm.
- Mất logo ngân hàng hoặc ví trên QR, nhưng mã vẫn quét bình thường.
- Sau này có thể chèn số tiền (tag 54) vào chuỗi để tạo QR riêng cho từng Phần chia, nếu ví hoặc ngân hàng của Quỹ chấp nhận.
