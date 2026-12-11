# Quy ước giao diện

Các quy ước giao diện đã chốt với Thủ quỹ qua các lần test thủ công (issue #28, PR #29, #30). Prototype trên nhánh `prototype/ui` là điểm xuất phát; khi khác nhau thì tài liệu này đúng hơn. Thành phần dùng chung nằm ở `src/ui/`, màn hình chỉ import từ đó.

## Điều hướng

- **Nút quay lại về trang trước trong app**, không về một trang cố định (ADR 0008). `TopBar backTo` chỉ là trang dự phòng khi không có trang trước (mở thẳng bằng link, tải lại ở trang đầu). Lưu hoặc xoá trong form cũng quay về trang trước (`useGoBack`). Riêng tạo Buổi chơi mới thì thay form bằng chi tiết Buổi chơi vừa tạo.
- **Lối tắt trên Tổng quan**: đầu mỗi khối có mũi tên sang màn đầy đủ: Công nợ → Công nợ, Tháng → Sổ của tháng đó, Kho cầu → tab Kho cầu, Thu chi gần đây → Sổ. Lối tắt là icon, không dùng link chữ.
- **Dòng bấm được có mũi tên ở mép phải** (Danh bạ) và bấm được cả dòng (`.list-row.row-link`). Các nút khác trong dòng (nút `…`) vẫn bấm riêng.

## Người chơi và Buổi chơi

- **Avatar chữ viết tắt** (`Initials`): lấy chữ đầu của từ đầu và chữ đầu của từ cuối (`Nguyễn Tiến Tài` → `NT`); tên một từ thì một chữ; bỏ phần trong ngoặc. Màu cố định theo tên. Avatar có ở mọi danh sách Người chơi: Danh bạ, sheet Thêm Khách / Thêm Thành viên cố định, form và chi tiết Buổi chơi, Phí tháng, Công nợ, khối Công nợ trên Tổng quan. Avatar chỉ để trang trí (`aria-hidden`), tên đầy đủ luôn hiện bên cạnh.
- **Danh sách Buổi chơi**: đầu dòng là avatar thứ (`T2`…`T7`, `CN`; ngày thường xanh, cuối tuần cam). Tiêu đề là ngày `dd/mm`, vì tháng đã có ở bộ chọn tháng.
- **Danh bạ**: hai nút dưới là "Giao lưu" (thêm Người chơi, chơi với tư cách Khách) và "Cố định" (thêm Thành viên cố định). Nút xác nhận trong sheet Thêm Người chơi là "Thêm".
- **Form Buổi chơi**:
  - Tiêu đề phần người là "Người tham gia (N)", với N là số Người tham gia. Mẫu số chia chỉ hiện ở thanh dưới.
  - Nút trạng thái dùng tên rút gọn **Có mặt / Vắng, tính / Vắng, miễn** để vừa một dòng. Tên đầy đủ theo `GLOSSARY.md` là nhãn cho trình đọc màn hình.
  - Sheet Thêm Khách chọn nhiều người một lần, rồi bấm "Thêm N người". Khách mới gõ tên chỉ được lưu vào Danh bạ khi bấm Thêm.
- **Chi tiết Buổi chơi**:
  - Mỗi dòng có hai hàng. Hàng trên là tên, rồi nhãn Cố định/Khách và nhãn Đã trả/Chưa trả ở góc phải; "Chưa trả" là nhãn cam đặc cho nổi bật. Hàng dưới là nút trạng thái, rồi số tiền và công tắc đã trả ở góc phải.
  - Bấm nút trạng thái mở sheet để đổi nhanh, không cần vào màn Sửa.
  - Sửa nhanh số cầu bằng cách bấm chữ "N quả cầu" trên khung xanh, hoặc icon bút đứng trước số tiền ở dòng Tiền cầu. Cả hai mở sheet Chốt cầu, hoặc sheet Sửa số cầu nếu buổi đã Chốt cầu.
  - Nút Sửa Buổi chơi chỉ có trên header.
- **Lịch sử Kho cầu**: mỗi loại dòng có icon riêng: Lần nhập cầu là mũi tên vào (xanh lá), Buổi chơi là quả cầu, Mở sổ là cuốn sổ. Ngày (`T6 11/12`) hiện thành nhãn nổi.

## Màu và thao tác

- **Huỷ / Bỏ / Xoá màu đỏ**:
  - Nút Huỷ trong sheet dùng `Button variant="cancel"` (chữ đỏ).
  - Xoá hẳn dùng `variant="danger"` (nền đỏ).
  - Bỏ một mục trong form (bỏ Người tham gia, bỏ Chi phí, bỏ quả lẻ) dùng icon thùng rác đỏ (`IconButton tone="danger"`).
  - Nút X đóng sheet không phải thao tác xoá nên giữ màu thường.
- **Focus và hover**:
  - Sheet tự nhận focus khi mở (thay cho nút X), nên nút X không hiện viền focus trên iOS.
  - Viền focus của nút icon vẽ vào trong nút.
  - Nền hover chỉ có trên máy có chuột (`@media (hover: hover)`), vì trên điện thoại `:hover` bị dính lại sau khi chạm.
- **Ô chọn ngày** (`DateField`): app tự vẽ ngày `dd/mm/yyyy` kèm icon lịch; ô `<input type="date">` thật nằm trong suốt phủ lên trên. Lý do: iOS vẽ ô ngày theo kiểu riêng ("ngày 11 thg 12, 2026", không giãn hết chiều ngang).

## Chuyển động

Mọi chuyển động tắt khi hệ thống bật Giảm chuyển động. Thời lượng là biến CSS `--motion-*` trong `theme.css`.

| Hành động | Chuyển động |
| --- | --- |
| Mở trang (không phải tab) | Trượt nhẹ từ phải, hiện dần |
| Đổi tab | Nội dung hiện dần, nhích lên |
| Mở bottom sheet | Trượt lên từ đáy, nền tối hiện dần |
| Đóng bottom sheet | Trượt xuống, nền tối ẩn dần (`usePresence` giữ sheet thêm một nhịp để kịp chạy) |
| Toast | Rơi xuống từ trên |
| Thẻ Người tham gia, Chi phí, ô Quả lẻ mới | Hiện dần |
| Nút, nút trạng thái, ô chọn, công tắc | Đổi màu mượt; nút co nhẹ khi nhấn |

Chỉ animate các phần tử con của `.screen`, không animate chính nó: transform trên `.screen` sẽ kéo Dock và thanh tab (`position: fixed`) chạy theo.

Sheet chỉ dựng nội dung khi mở thì bọc bằng `usePresence(open)` và truyền `open` xuống `Sheet`, để nội dung còn hiện trong lúc trượt xuống mà vẫn dựng lại từ đầu ở lần mở sau.
