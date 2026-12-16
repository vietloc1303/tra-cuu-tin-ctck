# DESIGN.md: Tra cứu tin CTCK

Chế độ: **công cụ tra cứu** (impeccable: Operate). Quen thuộc, gọn, không trang trí. Sửa giao diện phải giữ các quy ước dưới đây.

## Bố cục
- Thanh trên (tên trang, thời điểm cập nhật · số tin · số công ty).
- 3 cột cao bằng màn hình, cuộn độc lập: bộ lọc `260px` | danh sách `380px` | khung đọc (phần còn lại).
- Dưới 980px: xếp 1 cột (không tối ưu điện thoại, chỉ không vỡ).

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
- Chỉ báo trạng thái (hover, focus, nhấn). 120–160ms, `cubic-bezier(0.23, 1, 0.32, 1)`, ghi rõ thuộc tính (không `transition: all`).
- Không animate khi chọn tin hay lọc. Tôn trọng `prefers-reduced-motion`.

## An toàn nội dung
Dữ liệu từ Excel chỉ đưa vào trang bằng `textContent`. Link chỉ nhận `http(s)`, mở tab mới với `rel="noopener noreferrer"`.
