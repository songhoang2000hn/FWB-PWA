# Nút quay lại về trang trước trong app

Ban đầu mỗi màn hình gắn cứng một trang đích cho nút quay lại, ví dụ Công nợ luôn về Tổng quan. Khi test thủ công, Thủ quỹ thấy việc này sai với thói quen dùng điện thoại: mở Công nợ từ tab Thêm thì quay lại phải về tab Thêm.

Quyết định: nút quay lại gọi `history.back()` khi trang trước thuộc app. Để biết điều đó, `installHistoryDepth()` (trong `src/ui/history.ts`, gọi một lần ở `main.tsx`) bọc `history.pushState`/`replaceState` và ghi độ sâu vào `history.state`:
- trang mở đầu tiên có độ sâu 0;
- mỗi lần push thì cộng 1;
- replace giữ nguyên độ sâu.

Nếu độ sâu là 0 thì không có trang trước trong app, ví dụ khi mở thẳng bằng link hoặc tải lại ở trang đầu. Khi đó nút quay lại đi tới trang dự phòng của màn (`TopBar backTo`, thay mục lịch sử hiện tại), để không thoát khỏi app. Sau khi lưu hoặc xoá, form cũng quay về trang trước bằng cùng cơ chế (`useGoBack`).

## Considered Options

- **Giữ trang đích cố định cho từng màn**: đơn giản, nhưng đây chính là hành vi Thủ quỹ thấy sai.
- **`history.back()` không kiểm tra**: khi trang được mở thẳng, nút quay lại sẽ thoát khỏi app hoặc về trang ngoài.
- **Tự giữ một ngăn xếp đường dẫn trong bộ nhớ**: mất khi tải lại, và lệch với nút Back của trình duyệt hay cử chỉ vuốt; `history.state` thì đi cùng mục lịch sử nên không bị lệch.
