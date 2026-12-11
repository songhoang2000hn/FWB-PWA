# Dòng sổ của Quỹ: một dòng chi mỗi Buổi chơi; Phí tháng đã đóng luôn là khoản thu

Sổ thu chi của Quỹ được tính lại từ dữ liệu gốc (ADR 0001) và chỉ gồm các bản ghi có ngày đến hết ngày đang xem, nên Số dư hiện tại là Số dư sau dòng cuối cùng tính đến hôm nay (ADR 0004).

Chi của một Buổi chơi (Tiền sân, Chi phí chung, Chi phí riêng) là một dòng sổ duy nhất, kèm số tiền từng phần, theo sau là các khoản thu của Buổi chơi đó (Khách đã trả Phần chia, hoàn lại Chi phí riêng) theo thứ tự Người tham gia. Thủ quỹ đối chiếu một Buổi chơi bằng một dòng chi thay vì ba dòng rời, và bấm vào là đến đúng Buổi chơi. Khoản 0đ không thành dòng sổ.

Phí tháng được đánh dấu đã đóng luôn là khoản thu theo ngày đóng, với mức Phí tháng hiệu lực của tháng đó, kể cả khi người đó không còn là Thành viên cố định của tháng ấy (ví dụ Kỳ thành viên bị sửa sau khi đã thu): Số dư phản ánh tiền mặt đã ghi nhận. Trường hợp này, và trường hợp đánh dấu đã đóng khi tháng chưa có mức Phí tháng (không thu được vì không biết số tiền), được báo thành cảnh báo của Quỹ để Thủ quỹ sửa.

## Considered Options

- **Tách Tiền sân, Chi phí chung, Chi phí riêng thành các dòng riêng**: sổ dài gấp ba mà Thủ quỹ vẫn phải gộp lại để khớp với tiền đã trả ở sân.
- **Bỏ qua Phí tháng của người không phải Thành viên cố định**: Số dư sẽ thiếu đúng số tiền Thủ quỹ đã cầm, mà không ai thấy lý do.

## Consequences

- Phí tháng của cùng một tháng được xếp trong ngày theo thời điểm tạo bản ghi Phí tháng của tháng đó, không theo lúc đánh dấu đã đóng (dữ liệu gốc không lưu thời điểm đánh dấu).
