# Gửi push qua Cloudflare Worker, giữ gói Spark

Thông báo về Lời mời cần đến được máy của người nhận cả khi app đang đóng (FCM + service worker, kèm badge số trên icon app). FCM chỉ nhận lệnh gửi từ nơi giữ service account, nên client không tự gửi được. Gói Spark (ADR 0001) không có Cloud Functions.

Quyết định: giữ gói Spark và gửi push qua một Cloudflare Worker ở gói miễn phí (không cần thẻ). Sau khi ghi Lời mời, câu trả lời Lời mời hoặc Huỷ liên kết, client gọi Worker kèm Firebase ID token. Worker xác thực token, đọc Firestore để chắc sự việc có thật và người gọi có quyền, rồi mới gửi FCM tới mọi thiết bị của người nhận. Service account chỉ nằm trong secret của Worker. Nội dung Thông báo vẫn suy ra từ Lời mời trong Firestore, push chỉ là kênh báo thêm.

## Considered Options

- **Lên gói Blaze, gửi bằng Cloud Functions**: gọn hơn và gần như 0đ, nhưng không có trần chi tiêu cứng. Chủ dự án muốn chắc chắn không mất phí và sẽ khoá thẻ; chỉ cần phát sinh vài cent (ví dụ lưu image của function) mà thẻ bị từ chối là cả billing account bị khoá và mọi dịch vụ, kể cả Firestore và Auth miễn phí, đều dừng.
- **Không làm push, chỉ thông báo trong app**: người được mời chỉ biết khi tự mở app.

## Consequences

- Có thêm một dịch vụ phải deploy và giữ secret, ngoài Firebase.
- Push chỉ đi khi client gọi được Worker; nếu ghi lúc offline thì app gọi lại khi có mạng, nên push có thể đến muộn.
