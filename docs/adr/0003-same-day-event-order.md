# Trong cùng một ngày, Lần nhập cầu được tính trước Buổi chơi

Mọi con số được tính lại bằng cách duyệt dữ liệu gốc của Nhóm theo thời gian (ADR 0001), nên cần một thứ tự cố định khi nhiều bản ghi cùng ngày. Thứ tự là: Mở sổ → Lần nhập cầu → Buổi chơi → các khoản khác (Phí tháng, Giao dịch khác, Điều chỉnh), rồi theo thời điểm tạo bản ghi. Thực tế Thủ quỹ thường mua cầu rồi mang ra sân dùng ngay trong ngày, nên Buổi chơi cùng ngày dùng Kho cầu và Giá bình quân đã gồm Lần nhập cầu đó.

## Considered Options

- **Chỉ theo thời điểm tạo bản ghi**: phụ thuộc việc Thủ quỹ nhập trước hay sau, cùng một dữ liệu có thể cho Giá bình quân khác nhau; Buổi chơi tạo trước (Chưa chốt cầu) sẽ đứng trước Lần nhập cầu cùng ngày.
- **Lưu giờ cụ thể cho mọi bản ghi**: chính xác hơn nhưng bắt Thủ quỹ nhập thêm một trường không ai nhớ.

## Consequences

- Một Buổi chơi dùng cầu từ Lần nhập cầu cùng ngày không bao giờ bị cảnh báo dùng quá Kho cầu.
- Muốn một Lần nhập cầu chỉ áp cho Buổi chơi sau đó thì phải ghi sang ngày hôm sau.
