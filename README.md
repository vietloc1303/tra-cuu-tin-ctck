# Tra cứu tin công bố thông tin CTCK

Trang web tĩnh (GitHub Pages) để tra cứu tin "công bố thông tin" của các công ty chứng khoán.
Dữ liệu: các file `data/tin_YYYY-MM.xlsx`. Nguồn: website các công ty chứng khoán, chỉ để tham khảo.

## Cập nhật dữ liệu (mỗi ngày)
Ở repo cào tin, sau khi cào xong:
```bash
python3 day_du_lieu.py
```
Lệnh chép các file `tin_YYYY-MM.xlsx` sang `data/` của repo này, commit và push.
GitHub Actions (`.github/workflows/dang-trang.yml`) tự chạy test, tạo `site/data.json` và đăng trang sau khoảng 1–2 phút.

## Chạy test
```bash
python3 tests/test_xuat_du_lieu.py   # cần openpyxl
node tests/test_loc.mjs
node tests/test_bao_loi.mjs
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
- Trang chặn máy tìm kiếm (`robots.txt` + thẻ `noindex`).
