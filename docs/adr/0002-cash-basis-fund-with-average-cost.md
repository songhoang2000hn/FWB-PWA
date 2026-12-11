# Quỹ tính theo tiền mặt; tiền cầu chia theo giá bình quân

Sheet cũ ghi tiền cầu là chi phí khi dùng (số quả × giá), nên số dư trên sheet không khớp tiền mặt thực có. App ghi Lần nhập cầu là khoản chi tiền mặt ngay khi mua, còn Buổi chơi chỉ trừ Kho cầu. Phần tiền cầu trong Phần chia được tính bằng số quả dùng × Giá bình quân của Kho cầu. Nhờ vậy Số dư luôn bằng tiền mặt thực có (sai lệch nhỏ do làm tròn được xử lý bằng Kiểm quỹ), và Khách vẫn trả đúng giá trị cầu họ dùng.

## Considered Options

- **Giữ cách của sheet (tính chi phí khi dùng)**: dễ hiểu nhưng Số dư không phải tiền mặt thực, Thủ quỹ không đối chiếu được.
- **Giá lần nhập gần nhất / FIFO**: giá lần nhập gần nhất lệch khi giá thay đổi; FIFO phức tạp hơn mà không cần thiết.
