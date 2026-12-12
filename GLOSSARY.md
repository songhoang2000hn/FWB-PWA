# Quỹ cầu lông

Sổ quỹ của một hoặc nhiều nhóm chơi cầu lông, do **Thủ quỹ** ghi chép: thu phí tháng của thành viên, thu tiền khách giao lưu, chi tiền sân, tiền cầu và các khoản khác, theo dõi kho cầu và công nợ.

## Nhóm và người

**Nhóm** (Group):
Một hội chơi cầu lông có **Quỹ**, **Kho cầu** và **Danh bạ** riêng, độc lập với các nhóm khác.
_Avoid_: Câu lạc bộ, team

**Xoá Nhóm** (Delete group):
Việc **Thủ quỹ** cất một **Nhóm** khỏi mọi danh sách; dữ liệu của Nhóm được giữ nguyên và có thể **Khôi phục**.

**Khôi phục** (Restore):
Việc đưa một **Nhóm** đã bị **Xoá Nhóm** trở lại như cũ, đủ mọi dữ liệu.

**Thủ quỹ** (Treasurer):
Chủ của một **Nhóm** và là người duy nhất ghi chép sổ của Nhóm đó; một người có thể là Thủ quỹ của nhiều Nhóm.
_Avoid_: Admin, quản lý

**Danh bạ** (Roster):
Danh sách mọi **Người chơi** từng gắn với một **Nhóm**, dù là **Thành viên cố định** hay **Khách**.

**Người chơi** (Player):
Một người trong **Danh bạ**; tư cách Thành viên cố định hay Khách được xác định theo từng tháng và từng **Buổi chơi**, không phải thuộc tính cố định của người đó.
_Avoid_: User, member (khi chưa rõ tư cách)

**Thành viên cố định** (Member):
**Người chơi** đang trong một **Kỳ thành viên**; đóng **Phí tháng** và được **Quỹ** trả phần chia của mình ở mỗi **Buổi chơi**.
_Avoid_: Hội viên, thành viên (không kèm "cố định")

**Kỳ thành viên** (Membership):
Khoảng tháng liên tục mà một **Người chơi** là **Thành viên cố định**, bắt đầu từ đầu một tháng và kết thúc vào cuối một tháng.

**Rời nhóm** (Leave):
Việc kết thúc một **Kỳ thành viên**: người đó vẫn đóng **Phí tháng** đến hết tháng cuối cùng, sau đó chỉ còn là **Khách**; lịch sử được giữ nguyên.
_Avoid_: Xoá thành viên

**Khách** (Guest):
**Người chơi** tham gia một **Buổi chơi** mà không phải **Thành viên cố định** tại thời điểm đó; trả tiền mặt cho phần chia của mình.
_Avoid_: Giao lưu, vãng lai. Ngoại lệ đã chốt với Thủ quỹ: nút "Giao lưu" ở Danh bạ (thêm Người chơi chơi với tư cách Khách), đặt cạnh nút "Cố định" cho ngắn gọn. Ở mọi chỗ khác vẫn gọi là Khách.

## Tài khoản và quyền

**Tài khoản** (Account):
Một người đăng nhập vào app; vào được một **Nhóm** khi là **Thủ quỹ** hoặc **Người xem** của Nhóm đó.
_Avoid_: User, người dùng. Người có tên trong **Danh bạ** là **Người chơi**, dù có Tài khoản hay không.

**Người xem** (Viewer):
**Tài khoản** được vào một **Nhóm** để xem toàn bộ sổ mà không ghi chép được gì.

**Liên kết** (Link):
Sự gắn một **Tài khoản** với một **Người chơi** trong **Danh bạ** của một **Nhóm**. Mọi Tài khoản vào được Nhóm, kể cả **Thủ quỹ**, đều có đúng một Liên kết trong Nhóm đó; mỗi Người chơi có tối đa một Liên kết.

**Lời mời** (Invitation):
Đề nghị của **Thủ quỹ** cho một email vào **Nhóm** làm **Người xem**, có thể kèm sẵn một **Người chơi** để **Liên kết**; người được mời đồng ý hoặc từ chối.

**Huỷ liên kết** (Unlink):
Việc bỏ **Liên kết** của một **Người xem**, do **Thủ quỹ** hoặc chính người đó thực hiện; Tài khoản thôi vào được Nhóm, còn **Người chơi** và lịch sử giữ nguyên.
_Avoid_: Rời nhóm (đã dùng cho **Kỳ thành viên**), xoá thành viên

**Thông báo** (Notification):
Tin báo cho một **Tài khoản** về **Lời mời**: có Lời mời mới gửi tới mình, hoặc Lời mời mình gửi đã được đồng ý hay từ chối.

## Tiền

**Quỹ** (Fund):
Tiền mặt thực có của một **Nhóm**; **Số dư** của nó cộng dồn liên tục qua các tháng.

**Số dư** (Balance):
Số tiền hiện có trong **Quỹ**: **Số dư mở sổ** cộng mọi khoản thu, trừ mọi khoản chi.

**Mở sổ** (Opening):
Thời điểm một **Nhóm** bắt đầu được ghi chép, kèm **Số dư mở sổ** và tồn kho cầu ban đầu; không phải là một khoản thu hay chi.

**QR Quỹ** (Fund QR):
Mã QR thanh toán mà **Người chơi** quét để chuyển tiền vào **Quỹ** của một **Nhóm**; mỗi Nhóm có tối đa một QR Quỹ.
_Avoid_: QR nhóm, QR ngân hàng

**Phí tháng** (Monthly fee):
Số tiền mỗi **Thành viên cố định** phải đóng cho một tháng; mỗi tháng có một mức, mặc định lấy theo tháng trước. Chỉ có hai trạng thái: đã đóng hoặc chưa đóng. Chỉ tính từ tháng **Mở sổ** trở đi; tháng chưa có mức (và không tháng nào trước đó có mức) thì chưa sinh **Công nợ**.
_Avoid_: Quỹ tháng (khi nói về số tiền một người đóng)

**Giao dịch khác** (Other transaction):
Khoản thu hoặc chi của **Quỹ** không gắn với **Buổi chơi**, **Phí tháng** hay **Lần nhập cầu** (ví dụ mua lưới, tài trợ).

**Kiểm quỹ** (Cash count):
Việc **Thủ quỹ** đếm tiền mặt thực tế và ghi một **Điều chỉnh** bằng phần chênh lệch so với **Số dư**.

**Điều chỉnh** (Adjustment):
Khoản thu hoặc chi sinh ra từ **Kiểm quỹ** để **Số dư** khớp tiền mặt thực tế.

**Công nợ** (Debt):
Số tiền một **Người chơi** còn nợ **Quỹ**: **Phí tháng** chưa đóng, **Phần chia** của **Khách** chưa trả, hoặc **Chi phí riêng** của **Thành viên cố định** chưa hoàn lại. Tính đến hôm nay: Phí tháng đến hết tháng hiện tại, Buổi chơi đã **Chốt cầu** có ngày không sau hôm nay.
_Avoid_: Nợ xấu, khoản phải thu

## Buổi chơi

**Buổi chơi** (Session):
Một lần nhóm thuê sân chơi, có **Tiền sân**, số quả cầu dùng, **Chi phí chung**, **Chi phí riêng** và danh sách người tham gia.
_Avoid_: Trận, ca

**Giờ chơi** (Play time):
Khoảng giờ bắt đầu và kết thúc của một **Buổi chơi**, nằm gọn trong ngày của Buổi chơi đó; mỗi Buổi chơi có đúng một Giờ chơi. Không ảnh hưởng **Tiền sân** hay **Phần chia**.
_Avoid_: Ca, ca chơi, khung giờ

**Người tham gia** (Participant):
Một **Người chơi** có tên trong **Buổi chơi**, kèm trạng thái có mặt hay vắng. Ba trạng thái: **Có mặt**, **Vắng, tính**, **Vắng, miễn**, dùng cùng tên cho Thành viên cố định và Khách. **Thành viên cố định** bị bỏ khỏi Buổi chơi thì không phải Người tham gia và không được tính gì.

**Chưa chốt cầu** (Unsettled):
Trạng thái của **Buổi chơi** chưa nhập số quả cầu đã dùng, thường vì được tạo trước khi đánh. **Phần chia** chỉ là tạm tính, chưa sinh **Công nợ** cho **Khách** và chưa ghi nhận Khách đã trả.

**Chốt cầu** (Settle):
Việc nhập số quả cầu đã dùng cho một **Buổi chơi**; từ đó **Phần chia** là chính thức và Khách bắt đầu nợ **Quỹ**.

**Tiền sân** (Court fee):
Tiền thuê sân của một **Buổi chơi**, do **Quỹ** trả; mặc định bằng Tiền sân của Buổi chơi trước đó.

**Chi phí chung** (Shared cost):
Khoản chi của **Buổi chơi** do **Quỹ** trả và được chia đều cho mọi người trong **Mẫu số chia**.

**Chi phí riêng** (Personal cost):
Khoản **Quỹ** trả hộ cho một **Người chơi** cụ thể trong **Buổi chơi** (ví dụ nước, cuốn cán), chỉ tính cho người đó.

**Mẫu số chia** (Split count):
Số người mà tổng **Tiền sân**, tiền cầu và **Chi phí chung** của **Buổi chơi** được chia cho: mọi **Người tham gia** có mặt, cộng những người **Vắng, tính**.

**Phần chia** (Share):
Số tiền một người trong **Mẫu số chia** phải gánh cho một **Buổi chơi**, cộng **Chi phí riêng** của người đó, làm tròn lên đến 1.000đ. **Quỹ** gánh Phần chia của **Thành viên cố định**; **Khách** tự trả.
_Avoid_: Thành tiền, tiền đầu người

**Vắng, tính** (Absent, counted):
Trạng thái của **Người tham gia** không đến **Buổi chơi** nhưng vẫn được tính vào **Mẫu số chia**. Với **Thành viên cố định**, Quỹ gánh phần này nên **Khách** trả ít hơn; với **Khách** (đã báo đi nhưng không đến), người đó vẫn trả **Phần chia**.
_Avoid_: Phạt, Vắng vẫn tính phần, Vắng vẫn trả

**Vắng, miễn** (Absent, not counted):
Trạng thái của **Người tham gia** không đến và không được tính vào **Mẫu số chia**; Chi phí riêng của người đó (nếu có) vẫn tính riêng cho họ.
_Avoid_: Vắng không tính, Vắng không trả

## Kho cầu

**Kho cầu** (Shuttle stock):
Số quả cầu một **Nhóm** đang có; mỗi Nhóm có một Kho cầu riêng.

**Ống cầu** (Tube):
Đơn vị mua cầu, gồm 12 quả.

**Lần nhập cầu** (Shuttle purchase):
Một lần **Quỹ** chi tiền mua cầu, gồm một số **Ống cầu** và tuỳ chọn một số quả lẻ; làm tăng **Kho cầu**.
_Avoid_: Nhập kho (khi nói về khoản chi)

**Giá bình quân** (Average cost):
Giá một quả cầu dùng để tính tiền cầu trong **Buổi chơi**: tổng tiền đã trả cho số cầu đang có trong **Kho cầu** chia cho số quả đó. Khi **Kho cầu** về 0 hoặc âm thì giữ giá gần nhất (ADR 0006).
