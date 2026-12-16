# Tra cứu tin công bố thông tin CTCK

Trang web tĩnh để tra cứu tin "công bố thông tin" của các công ty chứng khoán.
Dữ liệu: các file `data/tin_YYYY-MM.xlsx`. Nguồn: website các công ty chứng khoán, chỉ để tham khảo.

## Cập nhật dữ liệu (mỗi ngày)
Ở repo cào tin, sau khi cào xong:
```bash
python3 day_du_lieu.py
```
Lệnh chép các file `tin_YYYY-MM.xlsx` sang `data/` của repo này, commit và push.
Cloudflare Pages (dự án `tinctck`) tự dựng lại trang sau khoảng 1–2 phút: chạy
`python3 -m pip install openpyxl==3.1.5 && python3 scripts/xuat_du_lieu.py data site/data.json`, đăng thư mục `site/`
(biến môi trường `PYTHON_VERSION=3.12`). GitHub Actions (`.github/workflows/kiem-tra.yml`) chạy test song song;
test lỗi thì GitHub gửi mail báo, nhưng không chặn Cloudflare đăng trang.

## Chạy test
```bash
python3 tests/test_xuat_du_lieu.py   # cần openpyxl
node tests/test_loc.mjs
node tests/test_bao_loi.mjs
node tests/test_nhom.mjs
```

## Xem trên máy
```bash
python3 scripts/xuat_du_lieu.py data site/data.json
python3 -m http.server 8765 -d site
```
Mở http://localhost:8765/

## Cấu hình
- Báo lỗi: access key Web3Forms ở `site/cau_hinh.js` (mail gửi về email đã đăng ký với Web3Forms).
- Giao diện: xem `DESIGN.md`.
- Nhóm công ty do người xem tự tạo, lưu trên trình duyệt của họ (`localStorage`), không lưu trên máy chủ.
- Trang chặn máy tìm kiếm (`robots.txt` + thẻ `noindex`).
