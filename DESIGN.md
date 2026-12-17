# DESIGN.md: Tra cứu tin CTCK

Chế độ: **công cụ tra cứu** (impeccable: Operate). Quen thuộc, gọn, không trang trí. Sửa giao diện phải giữ các quy ước dưới đây.

## Bố cục
- Thanh trên (tên trang, thời điểm cập nhật · số tin · số công ty).
- 3 cột cao bằng màn hình, cuộn độc lập: bộ lọc `260px` | danh sách `380px` | khung đọc (phần còn lại).
- Dưới 980px: xếp 1 cột (không tối ưu điện thoại, chỉ không vỡ).
- Dòng công ty (tab "Công ty" và form nhóm): tên gọn, rồi mã CK chữ phụ 11px đậm (bảng `MA_CK` trong `site/loc.js`, bỏ nếu tên đã có mã đó), số tin dồn phải. Tìm công ty khớp tên đang hiện hoặc mã CK (không theo id trang nguồn; chưa lên sàn thì chỉ tìm bằng tên). Tên dễ nhầm sửa ở bảng `TEN_HIEN` (`site/loc.js`): "Chứng khoán Việt (VSC)" hiện là "Chứng khoán Việt" (VSC trùng mã cổ phiếu Viconship).
- Mục công ty trong cột lọc có 2 tab: **Công ty** (tìm + tích từng công ty) | **Nhóm** (nhóm tự tạo). Tab "Công ty" hiện số công ty đang chọn, tab "Nhóm" hiện số nhóm.

## Nhóm công ty
- Nhóm lưu trong `localStorage` của trình duyệt (`ctck-nhom`), không gửi đi đâu; tab đang mở lưu ở `ctck-tab-cong-ty`. Logic thuần ở `site/nhom.js`.
- Chọn nhóm = thêm các công ty của nhóm vào bộ lọc công ty (chung trạng thái với tab "Công ty" và URL). Ô tích nhóm: đủ / một phần (indeterminate) / chưa. Bỏ nhóm giữ lại công ty thuộc nhóm khác đang chọn trọn vẹn.
- Tạo/sửa mở ngay trong cột lọc (không hộp nổi): tên (tối đa 40 ký tự, không trùng), tìm + tích công ty, Lưu/Hủy, Esc để đóng. Nhóm mới điền sẵn công ty đang chọn. Sửa nhóm đang được chọn thì bộ lọc đi theo.
- Xóa: hỏi lại ngay trên dòng ("Xóa nhóm …?" Xóa / Hủy), mặc định focus Hủy.

## Màu
| Vai trò | Mã |
|---|---|
| Chính (nút chọn, link, focus) | `#0b5cad` |
| Chính đậm (tên trang, nhãn công ty) | `#083d78` |
| Nền nhạt (tin đang chọn, nhãn, hover) | `#eaf2fc` |
| Viền tin đang chọn / viền nút phụ | `#b9d3f2` |
| Viền thường | `#e3e9f2` |
| Chữ | `#0f1b2d` |
| Chữ phụ (≥4.5:1 trên trắng) | `#64748b` |
| Nền trang / nền cột lọc | `#f6f8fb` / `#fafbfd` |
| Tô từ khóa | `#fff1a8` |
| Thông báo vàng | nền `#fff7e6`, chữ `#8a5a00` |
| Bôi đen chữ | `#cfe1f7` |

Màu chính chỉ dùng cho hành động, lựa chọn hiện tại, trạng thái; không dùng để trang trí. Không gradient, không vạch màu một bên, không bóng cứng.

## Chữ
- 1 họ chữ: `Inter, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` (không tải font ngoài).
- Cỡ cố định (rem): 11 (nhãn công ty, ghi nguồn) · 12 (chữ phụ, nhãn ô lọc) · 13 (chữ thường) · 16 (tên trang) · 18 (tiêu đề bài).
- Số và ngày: `tabular-nums`. Toàn văn tối đa `72ch`, `line-height: 1.7`.

## Icon
SVG nội tuyến (sprite trong `index.html`), 16px, nét 1.5, đầu tròn. Không dùng emoji làm icon.

## Trạng thái
- Focus: `outline 2px #0b5cad`, offset 2px (chỉ khi dùng bàn phím).
- Nút nhấn: `transform: scale(0.97)` (trừ thẻ tin trong danh sách).
- Ô nhập focus: viền `#0b5cad` + quầng `rgba(11,92,173,.12)` 3px.
- Đang tải: khung xương (skeleton). Rỗng: "Không có tin phù hợp" + gợi ý + nút xóa bộ lọc. Lỗi: nêu lỗi + nút tải lại.
- Công ty có 0 tin khớp: chữ nhạt, vẫn chọn được.

## Chuyển động
- Chỉ `transform` và `opacity`; ghi rõ thuộc tính (không `transition: all`). Dưới 300ms, đóng nhanh hơn mở. Không thư viện (CSS transition, `@starting-style`, Web Animations API).
- Đường cong: `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)` (hiện/ẩn), `--ease-io: cubic-bezier(0.77, 0, 0.175, 1)` (đổi chỗ).
- **Thao tác bằng bàn phím (gõ chữ, phím mũi tên, Enter, phím cách) không có chuyển động**, chỉ bấm chuột mới có.

| Chỗ | Chuyển động |
|---|---|
| Danh sách công ty đổi thứ tự (bấm chọn công ty, nút ngày nhanh, đổi ngày, xóa bộ lọc) | Công ty trượt tới chỗ mới 220ms `--ease-io` (FLIP); mục mới mờ dần 160ms. Gõ ô tìm công ty: nhảy ngay |
| Khung đọc khi bấm chọn tin bằng chuột | Mờ dần + nhích lên 4px, 160ms |
| Danh sách tin sau khi lọc bằng chuột | Cả danh sách mờ dần 120ms (không lần lượt) |
| Lần đầu mở trang | Khung xương → khoảng 8 tin đầu mờ dần + nhích lên 6px lần lượt (trễ 0–180ms, không đều), 240ms; khung đọc mờ dần |
| "Xem thêm" (bấm chuột) | Tin vừa thêm hiện lần lượt như trên |
| Form báo lỗi (dưới bài và form chung) | Mở: mờ dần + trượt xuống 8px, 200ms; "Đã gửi" mờ dần vào; đóng: mờ đi 150ms |
| Tab Công ty/Nhóm (bấm chuột) | Nền trắng trượt sang 220ms `--ease-io`; nội dung tab mờ dần 120ms |
| Mở khung tạo/sửa nhóm | Mờ dần + trượt xuống 8px, 200ms; đóng: danh sách mờ dần 120ms |
| Hỏi xóa / xóa nhóm | Dòng hỏi mờ dần 120ms; xóa: dòng mờ đi 150ms rồi gỡ |
| Thông báo vàng "Chưa có tin hôm nay" | Mờ dần + nhích xuống 4px, 200ms |
| Nút, hover | Nút nhấn co 0.97; hover đổi màu 120–160ms, bọc trong `@media (hover: hover) and (pointer: fine)` |

- Không làm chuyển động cho: số đếm tin, tô vàng từ khóa, hover thẻ tin (chỉ đổi màu), cuộn.
- `prefers-reduced-motion: reduce`: giữ mờ dần, bỏ mọi di chuyển (trượt, nhích, co khi nhấn, sóng khung xương, cuộn mượt).

## An toàn nội dung
Dữ liệu từ Excel chỉ đưa vào trang bằng `textContent`. Link chỉ nhận `http(s)`, mở tab mới với `rel="noopener noreferrer"`.
