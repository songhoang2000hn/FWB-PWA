# Quy ước giao diện

Các quy ước giao diện đã chốt với Thủ quỹ qua các lần test thủ công (issue #28, PR #29, #30, #32; spec #40; issue #57; spec #62; issue #64, #65). Prototype trên nhánh `prototype/ui` là điểm xuất phát, prototype trên nhánh `prototype/qr-time-groups` cho đợt #40, nhánh `prototype/account-linking` cho đợt #62; khi khác nhau thì tài liệu này đúng hơn. Thành phần dùng chung nằm ở `src/ui/`, màn hình chỉ import từ đó.

## Điều hướng

- **Nút quay lại về trang trước trong app**, không về một trang cố định (ADR 0008). `TopBar backTo` chỉ là trang dự phòng khi không có trang trước (mở thẳng bằng link, tải lại ở trang đầu). Lưu hoặc xoá trong form cũng quay về trang trước (`useGoBack`). Riêng tạo Buổi chơi mới thì thay form bằng chi tiết Buổi chơi vừa tạo.
- **Lối tắt trên Tổng quan**:
  - Ngay dưới thẻ Số dư Quỹ có một dải chip cuộn ngang (`ShortcutStrip`, kiểu C trong prototype nhánh `prototype/qr-time-groups`); thẻ Số dư giữ căn trái. Mỗi chip gồm icon và nhãn ngắn ("Giao dịch" cho Giao dịch khác, "Sửa Nhóm" cho Sửa Nhóm và Mở sổ). Chip cuối luôn là **"Tất cả"** với icon lưới 4 ô, mở trang Tính năng.
  - Thủ quỹ chọn chip ở trang Tính năng bằng nút ☆ trên mỗi dòng (☆ đặc khi đã ghim, `aria-pressed`). Tối đa **4** mục; ghim mục thứ 5 thì toast "Tối đa 4 lối tắt. Bỏ ghim một mục trước." Chip xếp theo thứ tự danh sách trên trang Tính năng, không kéo thả.
  - Mặc định ghim Danh bạ, Giao dịch khác, QR Quỹ (chip vẫn theo thứ tự danh sách nên QR Quỹ đứng đầu). Ai đã lưu lựa chọn từ trước thì giữ nguyên lựa chọn đó, không tự thêm QR Quỹ. Lựa chọn lưu trên máy (localStorage `fwb.pinnedFeatures`), dùng chung cho mọi Nhóm; đọc lỗi hoặc dữ liệu hỏng thì dùng mặc định, id không còn thì bỏ qua (`src/screens/features/featureList.ts`).
  - Chip QR Quỹ: Nhóm đã có QR Quỹ thì mở thẳng QR toàn màn hình; chưa có thì mở màn QR Quỹ để tải ảnh lên.
  - Đầu mỗi khối của Tổng quan có mũi tên sang màn đầy đủ: Công nợ → Công nợ, Tháng → Sổ của tháng đó, Kho cầu → tab Kho cầu, Thu chi gần đây → Sổ. Lối tắt là icon, không dùng link chữ.
- **Trang Tính năng của Nhóm** (`/groups/:id/features`, không có thanh tab): đầu trang là mục "Lối tắt trên Tổng quan" (các chip đang ghim và ô "Còn trống"), rồi phần mang tên Nhóm liệt kê các màn ngoài tab: Sửa Nhóm và Mở sổ, QR Quỹ, Danh bạ, Sổ, Công nợ, Giao dịch khác, Kiểm quỹ, Tài khoản liên kết. Dòng phụ có thể theo dữ liệu của Nhóm (QR Quỹ ghi "Đã có…" hoặc "Chưa có…"). Bấm cả dòng mở màn tương ứng; nút ☆ bên phải bấm riêng. Thêm một tính năng mới là thêm một dòng vào `FEATURES`. Mở từ tab Thêm (dòng "Tính năng của Nhóm") hoặc chip "Tất cả". Các màn này lấy trang Tính năng làm trang dự phòng của nút quay lại.
  - Cuối trang, tách khỏi danh sách, là dòng **Xoá Nhóm** màu đỏ (icon thùng rác, dòng phụ "Ẩn Nhóm khỏi mọi danh sách, Khôi phục được ở màn Các Nhóm"); dòng này không nằm trong `FEATURES` nên không ghim được. Bấm vào mở ConfirmSheet "Xoá Nhóm <tên>?" với lời nhắn "Nhóm sẽ ẩn khỏi mọi danh sách. Dữ liệu được giữ nguyên; Khôi phục được ở màn Các Nhóm, mục Đã xoá." và hai nút Huỷ / Xoá Nhóm (đỏ).
  - Xoá xong: chuyển (thay trang hiện tại) sang Tổng quan của Nhóm đang dùng khác (đầu danh sách A–Z), toast "Đã xoá <tên>"; không còn Nhóm đang dùng nào thì về màn bắt đầu (Khôi phục được ở đó). Nhóm mở lần cuối được quên nếu là Nhóm vừa xoá; màn bắt đầu không tự mở lại Nhóm vừa xoá trong lần mở app này (`markGroupGone`), vì danh sách Nhóm có thể chưa kịp cập nhật.
- **Tab Thêm** chỉ còn: tài khoản; mục "Nhóm" (dòng "Các Nhóm" với phụ đề "N Nhóm · đang xem <tên>", dòng "Tính năng của Nhóm"); Giao diện; Đăng xuất.
- **Màn Các Nhóm** (`/groups/:id/groups`, mở từ dòng "Các Nhóm" ở tab Thêm; trang dự phòng của nút quay lại là tab Thêm): ô tìm "Tìm tên Nhóm", danh sách Nhóm hiện dần, Dock có nút chính "Tạo Nhóm mới".
  - Mỗi dòng: avatar vuông chữ viết tắt tên Nhóm (`Initials shape="square"`, màu cố định theo tên), tên Nhóm, dòng phụ là icon cuốn sổ nhỏ kèm "Mở sổ dd/mm/yyyy". Không hiện số thành viên, để không phải đọc thêm `memberships`. Nhóm đang xem có tag "Đang xem", các Nhóm khác có mũi tên.
  - Bấm cả dòng để chuyển sang Nhóm đó (mở Tổng quan) và toast "Đã chuyển sang <tên>". Bấm Nhóm đang xem thì chỉ về Tổng quan của nó, không toast.
  - Thứ tự: Nhóm đang xem đầu tiên, còn lại theo tên A–Z kiểu tiếng Việt (`visibleGroups` trong `src/screens/groups/groupList.ts`). Tìm theo tên không phân biệt hoa thường.
  - Bộ lọc Segmented "Đang dùng (N) | Đã xoá (M)" chỉ hiện khi có Nhóm đã xoá (Nhóm có `deletedAt`, tách bằng `splitGroups`). Khôi phục Nhóm đã xoá cuối cùng thì bộ lọc biến mất và quay về Đang dùng.
  - Mục **Đã xoá**: Nhóm xoá gần nhất đứng đầu; ô tìm vẫn lọc theo tên. Dòng phụ "Mở sổ dd/mm/yyyy · Xoá ngày dd/mm/yyyy"; bên phải là nút nhỏ **Khôi phục** (icon mũi tên vòng), bấm thì Khôi phục ngay và toast "Đã khôi phục <tên>". Dòng Nhóm đã xoá không bấm để mở được (`DeletedGroupRow`, truyền qua `renderRow` của `GroupPicker`).
- **Sheet "Chọn Nhóm"** (bấm tên Nhóm trên header Tổng quan) và màn "Không mở được Nhóm" dùng chung danh sách với màn Các Nhóm (`GroupList`/`GroupPicker` trong `src/screens/groups`): có ô tìm và hiện dần. Trong sheet chỉ chọn Nhóm đang dùng; bấm Nhóm đang xem thì chỉ đóng sheet. Footer của sheet có hai nút: **"Tất cả"** (icon lưới, bên trái) đóng sheet và mở màn Các Nhóm, rồi "Tạo Nhóm mới".
- **Nhóm đã xoá** không hiện ở danh sách nào ngoài mục Đã xoá (tab Thêm đếm, sheet Chọn Nhóm, màn bắt đầu chỉ dùng Nhóm đang dùng), và không xem hay sửa được cho tới khi Khôi phục: mở link `/groups/{id}/...` của Nhóm đã xoá (hoặc Nhóm mở lần cuối bị xoá từ máy khác) thì khung Nhóm quên Nhóm mở lần cuối, về màn bắt đầu và toast "Nhóm này đã bị xoá"; màn bắt đầu mở Nhóm đang dùng đầu tiên, không còn thì hiện màn bắt đầu (mục Lời mời và Người xem). Khi có mạng, màn bắt đầu chờ danh sách Nhóm từ server (tối đa 4 giây) rồi mới kết luận không còn Nhóm đang dùng, vì bộ nhớ đệm có thể chỉ mới có Nhóm vừa bị xoá.
- **Nhóm đã xoá khi không còn Nhóm đang dùng**: màn bắt đầu hiện thêm mục "Nhóm đã xoá" với nút Khôi phục ở mỗi dòng (màn Các Nhóm cần một Nhóm đang mở mới vào được); Khôi phục xong mở luôn Nhóm đó. Màn tạo Nhóm ("Tạo Nhóm đầu tiên") giờ chỉ còn form, nút quay lại về màn bắt đầu.
- **Về đầu trang khi chuyển trang** (`ScrollToTop` trong `src/ui/viewport.ts`): mỗi lần đường dẫn đổi (mở trang mới, đổi tab, kể cả bấm quay lại) thì cuộn về đầu trang; trình duyệt không tự khôi phục vị trí cuộn (`history.scrollRestoration = 'manual'`). Chỉ đổi tham số trên URL trong cùng trang (`?month=`) thì giữ nguyên vị trí cuộn.
- **Header dính đổ bóng khi cuộn** (`installScrollShadow` ghi `data-scrolled` lên `<html>`), để header tách khỏi nội dung.
- **Không cho phóng to** trên PWA: thẻ viewport `user-scalable=no`; với iOS (bỏ qua thẻ này) thì chặn thêm cử chỉ chụm ngón (`preventZoom`) và chạm hai lần (`touch-action: manipulation`). Ô nhập dùng chữ 16px để iOS không tự phóng to.
- **Không cho bôi chọn chữ** trên toàn app (`user-select: none`, và `-webkit-touch-callout: none` để iOS không hiện menu khi chạm giữ), để app giống ứng dụng cài trên máy. Riêng `input` và `textarea` vẫn chọn và sửa chữ được.
- **Dòng mở trang chi tiết bấm được cả dòng** (`.list-row.row-link`), kể cả phần số tiền, nhãn, avatar bên phải. Áp dụng cho mọi danh sách: Buổi chơi, Danh bạ, Phí tháng, Công nợ, Sổ, Kho cầu, Giao dịch khác, Kiểm quỹ, Tổng quan, chi tiết Người chơi. Nút và công tắc trong dòng (nút `…`, đã trả, Đã thu) vẫn bấm riêng. Danh bạ có thêm mũi tên ở mép phải.
- **Danh sách dài hiện dần** (`useIncrementalList` và `MoreLoader` trong `src/ui`): hiện 20 dòng đầu; cuộn gần cuối (phần tử canh `MoreLoader` ngay sau danh sách, theo dõi bằng `IntersectionObserver`) thì hiện thêm 20 dòng, cho đến hết. Dữ liệu đã có sẵn trong bộ nhớ (ADR 0001), nên chỉ là hiện dần, không đọc thêm Firestore. Đổi đường dẫn thì bắt đầu lại từ 20 dòng đầu; đổi bộ lọc hoặc ô tìm (tháng của Buổi chơi và Sổ, ô tìm Danh bạ) cũng vậy. Số đếm trên tiêu đề (`panel-count`, Danh bạ) vẫn là tổng số dòng. Áp dụng cho: Buổi chơi, Sổ, Danh bạ (Thành viên cố định rồi Người chơi khác, tính chung một lượt), Giao dịch khác, lịch sử Kho cầu (hiện dần theo dòng rồi mới chia theo tháng), Công nợ (theo người), Các Nhóm (cả trong sheet Chọn Nhóm). Trong bottom sheet, `MoreLoader` canh theo vùng cuộn của sheet (`.sheet-body`) thay cho cả màn hình. Trình duyệt không có `IntersectionObserver` thì hiện hết.

## Người chơi và Buổi chơi

- **Avatar chữ viết tắt** (`Initials`): lấy chữ đầu của từ đầu và chữ đầu của từ cuối (`Nguyễn Tiến Tài` → `NT`); tên một từ thì một chữ; bỏ phần trong ngoặc. Màu cố định theo tên. Avatar có ở mọi danh sách Người chơi: Danh bạ, sheet Thêm Khách / Thêm Thành viên cố định, form và chi tiết Buổi chơi, Phí tháng, Công nợ, khối Công nợ trên Tổng quan. Avatar chỉ để trang trí (`aria-hidden`), tên đầy đủ luôn hiện bên cạnh.
- **Danh sách Buổi chơi**: đầu dòng là avatar thứ hình vuông bo góc (`T2`…`T7`, `CN`; ngày thường xanh, cuối tuần cam), để khác avatar tròn của người. Tiêu đề là ngày `dd/mm` kèm Giờ chơi (`10/12 · 18:30–20:30`), vì tháng đã có ở bộ chọn tháng. Dòng phụ là tổng số Người tham gia và số quả (`3 người · 6 quả`). Mới nhất trước; các Buổi chơi cùng ngày xếp theo giờ bắt đầu.
- **Tên Buổi chơi** (`sessionTitle`) có Giờ chơi ở mọi chỗ: `T5 10/12 · 18:30–20:30` (Sổ, Thu chi gần đây, Chưa chốt cầu trên Tổng quan, lịch sử Kho cầu, header chi tiết Buổi chơi). Header chi tiết Buổi chơi chỉ ghi `T5 10/12 · 18:30–20:30`, bỏ chữ "Buổi chơi", vì ở bề rộng 375px kèm nút quay lại và nút Sửa thì tiêu đề đầy đủ bị cắt. Khoản Công nợ của Buổi chơi (màn Công nợ, chi tiết Người chơi) cũng ghi ngày kèm Giờ chơi: `Phần chia Buổi chơi 10/12 · 18:30–20:30`, `Chi phí riêng Buổi chơi 10/12 · 18:30–20:30`. Thứ tự dòng sổ vẫn theo ADR 0003, Giờ chơi không ảnh hưởng.
- **Trạng thái Người tham gia** dùng một bộ tên cho cả Thành viên cố định và Khách, ở mọi màn: **Có mặt / Vắng, tính / Vắng, miễn** (`GLOSSARY.md`).
- **Danh bạ**: hai nút dưới là "Giao lưu" (thêm Người chơi, chơi với tư cách Khách) và "Cố định" (thêm Thành viên cố định). Nút xác nhận trong sheet Thêm Người chơi là "Thêm".
- **Form Buổi chơi**:
  - Thứ tự ô: Ngày, Giờ chơi, Tiền sân. Giờ chơi là hai ô Bắt đầu – Kết thúc (`PlayTimeField`); bấm vào ô mở sheet chọn giờ: lưới giờ 00–23 sáu cột, hàng phút `:00 :15 :30 :45`, nút "Xong · HH:mm" (kiểu B trong prototype nhánh `prototype/qr-time-groups`). Không dùng `<input type="time">` vì iOS bỏ qua `step`.
  - Giờ chơi mặc định theo Buổi chơi trước (như Tiền sân), chưa có thì 18:30–20:30. Giờ kết thúc không sau giờ bắt đầu thì ô Kết thúc viền đỏ và báo lỗi ngay dưới ô, không chờ bấm Lưu.
  - Tiêu đề phần người là "Người tham gia (N)", với N là số Người tham gia. Mẫu số chia chỉ hiện ở thanh dưới.
  - Không có dòng giải thích dưới tiêu đề Chi phí chung.
  - Thanh dưới ghi tổng chi phí dạng `281.250đ / 2 người`; nút lưu ghi ngắn là "Lưu" (cả tạo mới và sửa).
  - Sheet Thêm Khách chọn nhiều người một lần, rồi bấm "Thêm N người". Khách mới gõ tên chỉ được lưu vào Danh bạ khi bấm Thêm.
  - Thẻ Người tham gia: hàng đầu là avatar, tên, nhãn Cố định/Khách đứng sát ngay sau tên (tên dài thì cắt bằng "…"); ở mép phải là thùng rác (bỏ khỏi Buổi chơi) rồi nút `+` thêm Chi phí riêng (chỉ có icon, `aria-label` "Thêm Chi phí riêng cho <tên>"). Không có link chữ "+ Chi phí riêng".
- **Chi tiết Buổi chơi**:
  - Dòng dưới số Phần chia trên khung xanh có icon đứng trước từng mục, chữ rút gọn: đồng hồ `18:30–20:30`, người `389.583đ / 6` (tổng chi phí / Mẫu số chia, dùng `/` thay chữ "chia"), quả cầu `7 quả`. Chưa Chốt cầu thì quả cầu kèm "**?**" (`aria-label` "Số cầu: chưa nhập"), bấm vào mở sheet Chốt cầu.
  - Mỗi dòng có hai hàng. Hàng trên là tên, rồi nhãn Cố định/Khách và nhãn Đã trả/Chưa trả ở góc phải; "Chưa trả" là nhãn cam đặc cho nổi bật. Hàng dưới là nút trạng thái, rồi số tiền và công tắc đã trả ở góc phải.
  - Dưới dòng chỉ ghi Chi phí riêng và "tạm tính" (Khách khi chưa Chốt cầu); không ghi "Quỹ gánh Phần chia" cho Thành viên cố định vì nhãn Cố định đã đủ nghĩa. Form Buổi chơi và chi tiết Người chơi cũng không ghi câu này; ở form, thẻ Thành viên cố định chỉ có dòng chú thích khi có Chi phí riêng.
  - Bấm nút trạng thái mở sheet để đổi nhanh, không cần vào màn Sửa.
  - Sửa nhanh số cầu bằng cách bấm chữ "N quả" trên khung xanh, hoặc icon bút đứng trước số tiền ở dòng Tiền cầu. Cả hai mở sheet Chốt cầu, hoặc sheet Sửa số cầu nếu buổi đã Chốt cầu.
  - Nút Sửa Buổi chơi chỉ có trên header.
  - Thanh dưới: [**Sao chép nội dung** (icon copy, chiếm phần rộng)] [QR]. Khi Chưa chốt cầu: [Sao chép] [QR] [**Chốt cầu** (chiếm phần rộng)]. Nút QR luôn chỉ có icon (`aria-label` "Mở QR Quỹ"); nút Sao chép chỉ có icon khi đứng cạnh Chốt cầu (`aria-label` "Sao chép nội dung"), để thanh dưới không tràn ở 375px. Buổi chơi đã Chốt cầu chỉ có hai nút nên nút Sao chép giữ chữ (Thủ quỹ đồng ý, issue #57). Nút chỉ có icon là `Button` không có chữ (`.btn.icon-only`, vuông 48px). Nút QR mở QR Quỹ toàn màn hình để Người chơi quét trả Phần chia; Nhóm chưa có QR Quỹ thì ẩn. Sao chép xong toast "Đã sao chép nội dung".
  - Văn bản gửi nhóm chat ghi thứ, ngày kèm Giờ chơi: `Buổi T7 10/01 · 18:30–20:30: sân 300k, 6 quả cầu, Nước 60k. 3 người, mỗi người 160k. Khách: Dũng 170k, Em 160k.`
- **Khung xanh Kho cầu**: dưới số quả là dòng nhỏ (cách 2px) "Giá bình quân …". Đủ từ một Ống cầu thì đứng trước là phần quy đổi (`2 ống + 6 quả · Giá bình quân …`); chưa đủ một ống hoặc Kho cầu âm thì bỏ phần này vì chỉ lặp lại số quả (Thủ quỹ đồng ý giữ phần quy đổi khi đủ ống, issue #57).
- **Lịch sử Kho cầu**: mỗi loại dòng có icon riêng: Lần nhập cầu là mũi tên vào (xanh lá), Buổi chơi là quả cầu, Mở sổ là cuốn sổ. Ngày (`T6 11/12`) hiện thành nhãn nổi, cách tên dòng một khoảng.
- **Tổng quan**: không ai nợ Quỹ thì ẩn hẳn khối Công nợ.
- **Phí tháng**:
  - Sheet **Thêm Thành viên cố định** (Phí tháng, Danh bạ) chọn nhiều người một lần như sheet Thêm Khách: dòng chọn có ô đánh dấu, gõ tên người mới thì thêm dòng "Thêm “<tên>”", nút "Thêm N người". Mọi người chọn trong một lần dùng chung ô "Bắt đầu Kỳ thành viên từ" (mặc định tháng sau, sớm nhất là tháng này: không lùi về tháng đã qua). Người mới chỉ được lưu vào Danh bạ khi bấm Thêm. Người nào có Kỳ thành viên chồng lấn (`membershipProblem`) thì báo lỗi theo tên và khoá nút Thêm.
  - Menu `…` của Thành viên cố định có thêm dòng đỏ **Xoá Kỳ thành viên** (cho trường hợp thêm nhầm; dòng không có chữ phụ), xoá Kỳ thành viên chứa tháng đang xem. Hộp xác nhận dùng chung với Sửa Kỳ thành viên (`ConfirmDeleteMembership`): báo Phí tháng, Phần chia, Công nợ sẽ được tính lại, muốn giữ lịch sử thì dùng Rời nhóm. Huỷ thì quay lại menu.
- **Chi tiết Người chơi**: mỗi phần (Công nợ hiện tại, Kỳ thành viên, Buổi chơi đã tham gia, Phí tháng đã đóng) là một khối `Panel`: đầu khối nền nhạt có icon, tiêu đề, số đếm hoặc tổng nợ ở góc phải; nội dung nằm trong thân khối viền bo góc. Buổi chơi trong khối dùng avatar thứ và ghi ngày kèm Giờ chơi như danh sách Buổi chơi (`10/12 · 18:30–20:30`); Buổi chơi khác năm nay thì ghi cả năm (`08/12/2025 · 18:30–20:30`). Giờ chơi không bị ngắt dòng giữa chừng.
- **Chi tiết Buổi chơi**: Người tham gia (số người ở góc phải), Chi phí và Văn bản gửi nhóm chat là ba khối `Panel` tách biệt. Trong khối Chi phí, Tổng chi phí và Mẫu số chia nằm dưới đường kẻ đậm (`.panel-total`).
- **Sổ**: tóm tắt tháng (Đầu tháng, Thu, Chi, Số dư) và danh sách Thu chi (số dòng ở góc phải) là hai khối `Panel`; dòng Số dư nằm dưới đường kẻ đậm. Mỗi dòng sổ (cả ở Thu chi gần đây trên Tổng quan) có icon theo loại: Phí tháng, Khách góp, Hoàn chi phí cá nhân, Buổi chơi, Nhập cầu, Giao dịch khác, Điều chỉnh; ô icon xanh lá với khoản thu, xanh dương với khoản chi.
- **Thanh trạng thái của PWA** (`meta theme-color`): xanh thương hiệu `#002D5C` ở chế độ sáng, trùng màu nền `#0b1726` ở chế độ tối. Màu theo lựa chọn Giao diện (sáng, tối, theo hệ thống), xem `src/ui/theme.ts`. Màn chờ khi mở PWA (`background_color` của manifest) dùng nền tối `#0b1726`, vì manifest chỉ nhận một màu, không theo sáng/tối. `index.html` đặt sẵn nền theo `prefers-color-scheme` để không chớp trắng trước khi CSS tải xong.
- **Màn chờ** (`SplashScreen`, khi đang đọc phiên đăng nhập hoặc tải danh sách Nhóm): logo 108px như màn Đăng nhập, dưới là chữ "Friends with Badminton". Logo nảy lên xuống như quả cầu được tâng, bóng mờ bên dưới co lại khi logo lên cao (kiểu A trong prototype nhánh `prototype/qr-time-groups`); khi bật Giảm chuyển động thì logo chỉ nhấp nháy nhẹ. Spinner lớn "Đang tải sổ của Nhóm" trong `GroupShell` giữ nguyên. Tên đầy đủ của PWA trong manifest cũng là "Friends with Badminton", tên ngắn vẫn là "FWB".
- **Trạng thái trống** (`Empty`): icon khay trống trong ô tròn và lời nhắn, dùng cho mọi danh sách chưa có dữ liệu hoặc không tìm thấy; trong sheet thì nhỏ hơn. Trong một `Panel` thì chỉ ghi một dòng chữ.

## Tài khoản và Liên kết

Mỗi Tài khoản vào được Nhóm có đúng một Liên kết với một Người chơi trong Danh bạ (`GLOSSARY.md`). Người chơi lưu Liên kết ở trường `accountId`; tìm Người chơi của mình bằng `linkedPlayer` (domain) hoặc `useMyPlayer` (`src/screens/roster`).

- **Icon Liên kết trên avatar** (kiểu B trong prototype nhánh `prototype/account-linking`): Người chơi đã Liên kết có icon mắt xích nhỏ trong vòng tròn nền trắng, đè lên góc dưới bên phải avatar (`Initials linked`). Icon có nhãn "Đã Liên kết" cho trình đọc màn hình (avatar vẫn `aria-hidden`). Dùng ở Danh bạ và sheet "Bạn là ai trong Danh bạ?".
- **Tag "Bạn"** (`Tag` màu trung tính) đứng sau nhãn Cố định/Khách ở dòng Danh bạ của chính mình (Người chơi Liên kết với Tài khoản đang đăng nhập).
- **Tạo Nhóm**: form có thêm ô bắt buộc "Tên của bạn trong Danh bạ" ngay dưới Tên Nhóm, điền sẵn tên Google, sửa được, chú thích "Bạn được thêm vào Danh bạ (là Khách) và Liên kết với tài khoản này." Người chơi này được ghi cùng batch với Nhóm, không có Kỳ thành viên. Form Sửa Nhóm không có ô này.
- **Gợi ý Liên kết ở Nhóm cũ** (Thủ quỹ chưa có Người chơi Liên kết trong Nhóm): đầu Tổng quan, trên thẻ Số dư Quỹ, là khối nền xanh nhạt (`.link-banner`): icon Liên kết, "Bạn là ai trong Danh bạ?", một dòng giải thích, nút nhỏ "Chọn trong Danh bạ", nút X ("Ẩn gợi ý Liên kết") ở góc. Nút X ẩn gợi ý của Nhóm đó trên máy này (localStorage `fwb.selfLinkHidden.<groupId>`). Liên kết xong thì gợi ý tự biến mất.
- **Sheet "Bạn là ai trong Danh bạ?"**: ô tìm "Tìm tên", danh sách Người chơi chọn một (radio, ô chọn tròn bên phải, hiện dần như mọi danh sách dài). Người chơi đã Liên kết với Tài khoản khác bị khoá, dòng phụ "Đã Liên kết người khác". Dòng cuối "Thêm “<tên>” vào Danh bạ" thêm Người chơi mới (là Khách); chọn dòng này thì hiện ô "Tên của bạn trong Danh bạ" điền sẵn tên Google, sửa được, trùng tên người có sẵn thì báo lỗi. Nút "Liên kết" ở đáy, khoá khi chưa chọn; xong thì toast "Đã Liên kết bạn với <tên>".
- **Chi tiết Người chơi, khối Tài khoản** (`Panel`, ngay dưới thẻ tư cách). Góc đầu khối: icon Liên kết khi đã Liên kết, icon đồng hồ cát khi đang có Lời mời Liên kết.
  - Người chơi của mình: dòng "Tài khoản của bạn" kèm email và tag "Thủ quỹ" hoặc "Người xem". Thủ quỹ không có Huỷ liên kết; Người xem có nút "Huỷ liên kết" (đỏ) để thôi vào Nhóm, hỏi lại bằng ConfirmSheet, xong thì về màn bắt đầu, toast "Đã thôi vào <Nhóm>".
  - Thủ quỹ xem Người chơi đã Liên kết với người khác: email, "Liên kết từ dd/mm/yyyy", tag "Người xem", nút "Huỷ liên kết" (hỏi lại).
  - Thủ quỹ xem Người chơi đang có Lời mời: email, "Gửi dd/mm/yyyy · Người xem", tag cam "Đang chờ", hai nút nhỏ "Huỷ Lời mời" (đỏ) và "Chia sẻ lại".
  - Thủ quỹ xem Người chơi chưa Liên kết: "Chưa có Tài khoản nào Liên kết với <tên>.", nút "Mời Liên kết"; nếu Thủ quỹ chưa có Liên kết trong Nhóm thì có thêm nút "Đây là tôi".
  - Người xem xem Người chơi khác: chỉ một dòng "<tên> đã Liên kết với một Tài khoản." hoặc "Chưa có Tài khoản nào Liên kết với <tên>.", không thấy email (ADR 0010).
- **Không xoá được Người chơi của Thủ quỹ**: dòng Xoá Người chơi bị khoá (mờ), dòng phụ "Không xoá được Người chơi của Thủ quỹ." Người chơi đang Liên kết với người khác hoặc đang có Lời mời cũng khoá, kèm lý do. Security Rules cũng chặn xoá Người chơi đang Liên kết.

## Lời mời và Người xem

Thủ quỹ mời bằng email Google; người được mời đồng ý thì vào Nhóm với quyền **Người xem**: đọc được cả sổ, không ghi gì (ADR 0010). Vai trò trong Nhóm hiện tại lấy từ `useCurrentGroup().role` (`'treasurer'` hoặc `'viewer'`, tính bằng `groupRole` trong domain); màn hình ẩn nút ghi bằng `useCanWrite()`, không tự so `ownerId`.

- **Màn bắt đầu** (`/` khi không có Nhóm để mở, hoặc mở link Nhóm không còn quyền vào; kiểu A trong prototype): tiêu đề "Nhóm của bạn" (hoặc "Không mở được Nhóm" kèm một câu giải thích), rồi lần lượt:
  - "Lời mời (N)": **thẻ trượt ngang** (`InvitationSlider`, scroll-snap, mỗi thẻ rộng khoảng 88% để thấy mép thẻ sau), chấm bên dưới cho biết đang ở thẻ nào; một Lời mời thì một thẻ, không có chấm. Thẻ: avatar vuông của Nhóm, câu "<Thủ quỹ> đã mời bạn Liên kết với Người chơi **<tên>**" hoặc "<Thủ quỹ> đã mời bạn vào Nhóm"; góc dưới trái là tên Nhóm và thời gian (cách ghi ở mục Thông báo), góc phải là "Từ chối" (đỏ, toast "Đã từ chối Lời mời của <Thủ quỹ>") và "Đồng ý" (mở trang Đồng ý Lời mời).
  - Chưa có Lời mời và chưa vào Nhóm nào: thẻ nhạt "Chưa có Lời mời nào…" kèm email của mình và nút "Sao chép email", để gửi Thủ quỹ nhờ mời.
  - "Nhóm đang vào": danh sách Nhóm (`GroupList`), hoặc "Bạn chưa vào Nhóm nào.".
  - "Nhóm đã xoá" (chỉ Nhóm của mình, khi không còn Nhóm đang dùng).
  - Nút viền đứt "Tạo Nhóm mới và làm Thủ quỹ"; chưa vào Nhóm nào thì có thêm link "Đăng xuất".
- **Trang Đồng ý Lời mời** (`/invitations/:id`, kiểu B: trang riêng có bước): đầu trang là avatar vuông, tên Nhóm, "Thủ quỹ: <tên>". Lời mời Liên kết: thẻ "Liên kết với Người chơi <tên>", dòng quyền (icon mắt "Xem Số dư Quỹ, Buổi chơi, Công nợ, Phí tháng, Kho cầu"), Dock "Từ chối" / "Đồng ý". Lời mời vào Nhóm có hai bước "Xem Lời mời" → "Thông tin của bạn": Dock "Từ chối" / "Tiếp tục", rồi form "Tên của bạn trong Danh bạ" (điền sẵn tên Google, báo trùng với tên các Người chơi lúc mời) và "Ghi chú (không bắt buộc)", nút "Vào Nhóm". Xong thì mở Tổng quan của Nhóm, toast "Đã vào <Nhóm>". Lời mời không còn chờ thì ghi "Lời mời này không còn chờ bạn trả lời."
- **Tag "Người xem"** (`Tag` màu Cố định): ở dòng Nhóm trong danh sách Nhóm (sheet Chọn Nhóm, màn Các Nhóm, màn bắt đầu), ở khối Tài khoản, trang Tài khoản liên kết. Nút tên Nhóm trên header Tổng quan ghi "Nhóm · Người xem" thay cho "Nhóm".
- **Khối "Tôi"** (`MyBlock`, đầu Tổng quan, trên thẻ Số dư Quỹ; kiểu A trong prototype): hiện khi Tài khoản có Người chơi Liên kết (Người xem và Thủ quỹ đã Liên kết). Đầu khối: avatar, "Tôi · <tên>", tag Cố định/Khách, mũi tên mở trang Người chơi của mình. Thân: "Công nợ của tôi" (tối đa hai khoản, số tiền đỏ, hoặc tag "Đã đủ"), "Phí tháng M" kèm Đã đóng/Chưa đóng (khi là Thành viên cố định), "Buổi gần nhất" kèm Phần chia; đang nợ và Nhóm có QR Quỹ thì có nút "Chuyển khoản vào Quỹ" mở QR toàn màn hình.
- **Tên hiển thị luôn là tên Người chơi**, không dùng tên Google: Lời mời ghi tên Người chơi của Thủ quỹ (chưa Liên kết thì "Thủ quỹ"), khối Tôi và Danh bạ ghi tên trong Danh bạ.
- **Người xem không thấy các nút ghi**:
  - Tổng quan: Dock (Nhập cầu, Thêm Buổi chơi), link Kiểm quỹ, gợi ý Liên kết.
  - Trang Tính năng và lối tắt: Sửa Nhóm và Mở sổ, Kiểm quỹ, Tài khoản liên kết, dòng Xoá Nhóm. Mở thẳng link các trang chỉ Thủ quỹ (Sửa Nhóm, Tài khoản liên kết, form Buổi chơi, Lần nhập cầu, Giao dịch khác, Kiểm quỹ, Điều chỉnh) thì về Tổng quan (`treasurerOnly` trong `GroupShell`).
  - Buổi chơi: Dock thêm Buổi chơi; ở chi tiết là nút Sửa, Chốt cầu, sửa số cầu, công tắc đã trả, Xoá; nút trạng thái Người tham gia thành nhãn tĩnh.
  - Phí tháng: Dock, sửa mức, công tắc đã đóng và menu `…` (thay bằng tag Đã đóng/Chưa đóng), Bỏ đánh dấu.
  - Kho cầu, Sổ, Giao dịch khác: Dock; dòng Lần nhập cầu, Giao dịch khác, Điều chỉnh không mở form (dòng Buổi chơi vẫn mở chi tiết).
  - Công nợ: "Đã thu", "Thu hết". QR Quỹ: Đổi, Xoá, tải ảnh lên.
  - Danh bạ và chi tiết Người chơi: Dock thêm Người chơi, menu `…`, Sửa tên, nút Kỳ thành viên, Xoá Người chơi.
- **Trang Tài khoản liên kết** (`/groups/:id/accounts`, chỉ Thủ quỹ, mở từ trang Tính năng): "Đang vào Nhóm (N)": dòng của Thủ quỹ đứng đầu (tag "Thủ quỹ"), rồi từng Người xem (tên Người chơi, email, tag "Người xem", nút `…`: "Mở trong Danh bạ", "Huỷ liên kết"). "Lời mời đang chờ (M)": email, loại Lời mời và ngày gửi, nút `…`: "Chia sẻ lại", "Huỷ Lời mời". Ghi chú nhỏ "Chỉ Thủ quỹ thấy trang này và các email."; Dock "Mời vào Nhóm".
- **Sheet mời** (`InviteSheet`): mở từ "Mời Liên kết" (tiêu đề "Mời <tên> Liên kết") hoặc "Mời vào Nhóm". Ô "Email Google của người được mời", câu giải thích quyền Người xem, nút "Gửi Lời mời". Email sai, đã vào Nhóm, đã có Lời mời, Người chơi đã Liên kết hoặc đã được mời thì báo lỗi dưới ô (`inviteProblem`). Gửi xong chuyển sang bước "Đã gửi Lời mời": tin nhắn soạn sẵn trong khung trích dẫn, nút "Xong" và "Chia sẻ" (Web Share; trình duyệt không có thì sao chép, toast "Đã sao chép tin nhắn mời").
- **Icon đồng hồ cát trên avatar** (`Initials pending`, nhãn "Đang mời Liên kết"): Người chơi đang có Lời mời Liên kết, ở Danh bạ của Thủ quỹ. Sheet "Bạn là ai trong Danh bạ?" khoá Người chơi này, dòng phụ "Đang có Lời mời".

## Thông báo

- **Nguồn**: không có collection riêng, Thông báo suy ra từ Lời mời (`deriveNotifications`, ADR 0011). Gửi tới mình: Lời mời đang chờ có email của mình, nằm trong danh sách cho tới khi được trả lời. Mình gửi: Lời mời đã đồng ý, từ chối hoặc Người xem tự Huỷ liên kết; Lời mời mình huỷ (`cancelled`) và Người xem mình Huỷ liên kết (`removed`) không tạo Thông báo.
- **Câu chữ** luôn dùng tên Người chơi, không dùng tên Google: "Lan đã mời bạn vào Nhóm", "Tuấn đã mời bạn Liên kết với Người chơi **X**", "Huy A7 đã đồng ý Liên kết với Người chơi Huy A7", "Phong đã đồng ý vào Nhóm và tự thêm mình vào Danh bạ", "Minh đã từ chối Liên kết với Người chơi Minh", "Lập A7 đã thôi vào Nhóm (Huỷ liên kết)". Lời mời vào Nhóm bị từ chối thì chưa có Người chơi: "nghia.a7@gmail.com đã từ chối Lời mời vào Nhóm".
- **Chuông** (`NotificationBell`, kiểu A trong prototype) ở cuối header của màn bắt đầu và mọi màn trong Nhóm (kể cả header riêng của Tổng quan). App đặt chuông qua `TopBarExtraContext` (`WithNotificationBell` bọc route `/` và `/groups/...`), màn hình không tự thêm. Có Thông báo chưa đọc thì có số đỏ trên góc chuông (quá 99 thì "99+"), nhãn "Thông báo, N chưa đọc". Bấm vào mở trang Thông báo.
- **Đã đọc**: một mốc cho mỗi Tài khoản, `users/{uid}.notificationsReadAt`; Thông báo mới hơn mốc là chưa đọc (chưa có mốc thì mọi Thông báo đều chưa đọc). Đang mở trang Thông báo thì mốc được ghi lại (bây giờ, hoặc Thông báo mới nhất nếu đồng hồ máy kia đi trước), nên số trên chuông về 0. Chấm chưa đọc và chữ đậm trên trang vẫn theo mốc lúc mở trang, để biết Thông báo nào mới.
- **Trang Thông báo** (`/notifications`, ngoài mọi Nhóm vì gom từ mọi Nhóm; nút quay lại về trang trước): bộ lọc `Segmented` "Tất cả | Lời mời (n)", "Lời mời" chỉ gồm Lời mời đang chờ mình trả lời. Danh sách mới nhất ở đầu, hiện dần 20 dòng (`useIncrementalList` + `MoreLoader`), không giới hạn số ngày. Mỗi dòng: icon tròn theo loại (thư xanh: Lời mời mới; dấu tích xanh lá: đồng ý; dấu X đỏ: từ chối; icon Huỷ liên kết xám), câu chữ, dòng phụ icon Nhóm + tên Nhóm và icon đồng hồ + thời gian, chấm xanh bên phải khi chưa đọc. Lời mời đang chờ có thêm "Từ chối" và "Đồng ý" ngay trên dòng (`InvitationActions`, như thẻ Lời mời). Trống: "Chưa có Thông báo" (bộ lọc Lời mời: "Chưa có Lời mời nào đang chờ bạn").
- **Thẻ "Bật thông báo trên máy này"** (`PushCard`, đầu trang Thông báo, issue #66): không bao giờ hỏi quyền thông báo lúc đăng nhập, chỉ khi bấm Bật trên thẻ.
  - **Chưa bật**: icon chuông, "Bật thông báo trên máy này", dòng phụ "Biết ngay khi có Lời mời hoặc khi người được mời trả lời, kể cả lúc không mở app.", nút "Bật" (xanh, nhỏ). Bấm thì xin quyền, lấy token FCM, lưu `users/{uid}/devices/{token}`; xong thì toast "Đã bật thông báo trên máy này", lỗi thì "Không bật được thông báo. Thử lại sau.".
  - **iPhone chưa cài** (iOS, không chạy standalone): icon điện thoại, "Nhận thông báo trên iPhone", ghi chú cần Thêm vào Màn hình chính (iOS 16.4 trở lên) và ba bước: Chia sẻ → Thêm vào Màn hình chính → mở app từ Màn hình chính rồi bật.
  - **Đã bật**, trình duyệt không hỗ trợ, hoặc push đang tắt (thiếu `VITE_PUSH_WORKER_URL`): không hiện gì. **Bị chặn**: chỉ một dòng ghi chú nhỏ hướng dẫn cho phép lại trong cài đặt.
- **Push và badge** (push bật): nội dung push là câu chữ của Thông báo (tiêu đề là tên Nhóm); bấm vào mở trang Thông báo. Số trên icon app (`setAppBadge`) bằng số trên chuông; mở trang Thông báo thì xoá. Android chỉ hiện chấm trên icon, không hiện số; trình duyệt không hỗ trợ thì bỏ qua.
- **Cách ghi thời gian** (`formatRelativeTime`, giờ Việt Nam; dùng cho Thông báo và thẻ Lời mời): dưới 1 phút "Vừa xong", dưới 1 giờ "5 phút trước", trong hôm nay "14:30", hôm qua "Hôm qua 20:15", cũ hơn "09/12 18:42", khác năm thì thêm năm "09/12/2025 18:42".

## QR Quỹ

QR Quỹ lưu dạng chuỗi thanh toán, không lưu ảnh (ADR 0009).

- **Đọc ảnh** (`readQrImage` trong `src/ui`): đọc ngay trên máy bằng `jsqr` (chỉ tải thư viện khi chọn ảnh), thu ảnh về cạnh dài tối đa 1000px, thử cả ảnh đảo màu. Chỉ nhận chuỗi bắt đầu bằng `000201` (`fundQrProblem` trong domain). Ảnh không đọc được: "Không đọc được QR thanh toán, thử ảnh rõ hơn."; có QR nhưng không phải mã thanh toán: "Ảnh có QR nhưng không phải QR thanh toán. Chọn ảnh QR chuyển khoản." Lỗi hiện ngay dưới nút chọn ảnh, không lưu gì.
- **Vẽ QR** (`QrCode`): vẽ lại từ chuỗi bằng `qrcode-generator`, mức sửa lỗi M, đen trên nền trắng, không logo, lề trắng 4 ô. Ở mọi chỗ (thẻ, ảnh thu nhỏ, toàn màn hình) QR luôn nằm trên nền trắng, kể cả chế độ tối.
- **Màn QR Quỹ** (`/groups/:id/qr`, mở từ trang Tính năng hoặc chip khi chưa có QR): đã có QR thì thẻ trắng (QR, tên Nhóm, "Quét để chuyển tiền vào Quỹ"), nút "Mở toàn màn hình", rồi "Đổi QR" và "Xoá QR" (Xoá hỏi lại bằng ConfirmSheet); chưa có thì trạng thái trống và nút "Chọn ảnh QR". Đổi hay xoá lưu ngay, kèm toast.
- **Form Tạo Nhóm và Sửa Nhóm**: mục "QR Quỹ" (không bắt buộc) giữa Tên Nhóm và Mở sổ. Chưa có QR: nút viền đứt "Tải ảnh QR lên (không bắt buộc)". Đã có: ảnh QR thu nhỏ, rồi hai nút Đổi và Xoá. QR chỉ lưu khi bấm nút gửi form.
- **QR toàn màn hình** (`QrFullscreen`, `<dialog>` modal): nền trắng phủ kín màn hình, QR lớn, tên Nhóm, "Quét để chuyển tiền vào Quỹ", nút X ở góc; Esc cũng đóng. Mở từ nút "Mở toàn màn hình", chip QR Quỹ và nút QR ở chi tiết Buổi chơi.
- **Nút chọn file** (`FileButton`): `<label class="btn">` bọc ô `<input type="file">` ẩn, nên chữ trên nút là nhãn của ô chọn file.

## Màu và thao tác

- **Huỷ / Bỏ / Xoá màu đỏ**:
  - Nút Huỷ trong sheet dùng `Button variant="cancel"` (chữ đỏ).
  - Xoá hẳn dùng `variant="danger"` (nền đỏ).
  - Bỏ một mục trong form (bỏ Người tham gia, bỏ Chi phí, bỏ quả lẻ) dùng icon thùng rác đỏ (`IconButton tone="danger"`).
  - Nút X đóng sheet không phải thao tác xoá nên giữ màu thường.
- **Focus và hover**:
  - Sheet tự nhận focus khi mở (thay cho nút X), nên nút X không hiện viền focus trên iOS.
  - Viền focus của nút icon vẽ vào trong nút.
  - Mọi `<button>` bỏ padding mặc định của trình duyệt (`button { padding: 0 }`); nút cần khoảng đệm thì tự đặt. Safari iOS đặt padding ngang 1em: nút icon 44px/36px khi đó có vùng nội dung hẹp hơn icon, icon tràn sang phải nên nền khi nhấn/focus trông lệch so với icon (issue #57).
  - Nút X của QR toàn màn hình có nền nhấn sáng (`#e8edf3`) vì luôn nằm trên nền trắng.
  - Viền focus của ô tìm (`.search-input`) cũng vẽ vào trong ô (`outline-offset` âm), để header dính không che mép trên khi chưa cuộn.
  - Nền hover chỉ có trên máy có chuột (`@media (hover: hover)`), vì trên điện thoại `:hover` bị dính lại sau khi chạm.
- **Ô chọn ngày** (`DateField`): app tự vẽ ngày `dd/mm/yyyy` kèm icon lịch; ô `<input type="date">` thật nằm trong suốt phủ lên trên. Lý do: iOS vẽ ô ngày theo kiểu riêng ("ngày 11 thg 12, 2026", không giãn hết chiều ngang).

## Chuyển động

Mọi chuyển động tắt khi hệ thống bật Giảm chuyển động, trừ logo màn chờ chuyển sang nhấp nháy nhẹ. Thời lượng là biến CSS `--motion-*` trong `theme.css`.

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
