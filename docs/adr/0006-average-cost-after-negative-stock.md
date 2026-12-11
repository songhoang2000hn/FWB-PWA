# Kho cầu về 0 hoặc âm: giữ Giá bình quân gần nhất, nhập lại thì bắt đầu từ giá của Lần nhập cầu

Giá bình quân là bình quân gia quyền di động (ADR 0002). Kho cầu có thể về 0, hoặc âm khi Buổi chơi dùng quá Kho cầu (thường do Thủ quỹ chưa ghi một Lần nhập cầu). Khi đó Giá bình quân giữ giá gần nhất, nên Buổi chơi dùng quá Kho cầu vẫn tính tiền cầu theo giá đó và được cảnh báo. Ở Lần nhập cầu tiếp theo, nếu Kho cầu trước đó là 0 hoặc âm thì Giá bình quân bằng tổng tiền của Lần nhập cầu chia cho số quả nhập; số cầu thiếu đã được tính tiền ở các Buổi chơi trước nên không gộp vào giá mới.

## Considered Options

- **Tiếp tục bình quân gia quyền với số quả âm**: (số quả âm × giá cũ + tiền nhập) / số quả sau nhập. Cho ra giá vô lý: cao hơn giá nhập khi giá tăng, thậm chí âm, dù không quả cầu nào thực sự có giá đó.

## Consequences

- Giá bình quân luôn nằm giữa các giá đã thực trả cho số cầu đang có.
- Chênh lệch giữa giá cũ đã tính cho số cầu thiếu và giá thực của Lần nhập cầu bù vào không đi vào Giá bình quân; Số dư vẫn đúng tiền mặt vì Lần nhập cầu là khoản chi theo đúng tổng tiền.
