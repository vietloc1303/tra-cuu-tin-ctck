"""Kiểm thử offline script xuất dữ liệu:  python3 tests/test_xuat_du_lieu.py"""
import json
import subprocess
import sys
import tempfile
from datetime import datetime
from pathlib import Path

from openpyxl import Workbook

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import xuat_du_lieu as x  # noqa: E402

COT = ["Công ty", "Danh mục", "Tiêu đề", "Ngày đăng", "Link", "Nội dung", "Link đính kèm", "Thời điểm cào"]
passed = 0


def check(cond, msg):
    global passed
    assert cond, "FAIL: " + msg
    passed += 1
    print("  ok:", msg)


def tao_excel(path, dong, cot=COT):
    wb = Workbook()
    ws = wb.active
    ws.title = "Tin tức"
    ws.append(cot)
    for d in dong:
        ws.append(d)
    wb.save(path)


def du_lieu_mau(thu_muc: Path):
    tao_excel(thu_muc / "tin_2026-11.xlsx", [
        ["Chứng khoán OCBS", "CBTT", "Tin A", datetime(2026, 11, 30), "https://x/a", "bản cũ",
         "https://x/1.pdf\n\n  https://x/2.pdf \njavascript:alert(1)\nhttps://x/1.pdf", datetime(2026, 12, 1, 9, 0)],
        ["Chứng khoán SBSI", "Tin", "Tin B không ngày", None, "https://x/b", None, None, datetime(2026, 12, 1, 9, 5)],
        [None, None, None, None, None, None, None, None],
    ])
    tao_excel(thu_muc / "tin_2026-12.xlsx", [
        ["Chứng khoán OCBS", "CBTT", "Tin A", datetime(2026, 11, 30), "https://x/a", "bản mới",
         "https://x/1.pdf\nhttps://x/2.pdf", datetime(2026, 12, 10, 8, 0)],
        ["Chứng khoán LPBS", "CBTT", "Tin C", datetime(2026, 12, 15), "javascript:alert(2)",
         "<script>alert(1)</script>", "", datetime(2026, 12, 15, 20, 17, 16)],
    ])


def test_gop():
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        du_lieu_mau(td)
        kq = x.gop(sorted(td.glob("tin_*.xlsx")))
        tin = kq["tin"]
        check(len(tin) == 3, "gộp 2 file, bỏ dòng trống, bỏ tin trùng (công ty + link) -> 3 tin")
        a = next(t for t in tin if t["t"] == "Tin A")
        check(a["n"] == "bản mới", "tin trùng giữ bản ở file tháng mới hơn")
        check(a["f"] == ["https://x/1.pdf", "https://x/2.pdf"],
              "đính kèm: tách dòng, bỏ rỗng, bỏ link không phải http(s), bỏ trùng")
        check([t["d"] for t in tin] == ["2026-12-15", "2026-11-30", ""], "sắp ngày giảm dần, tin không ngày ở cuối")
        c = tin[0]
        check(c["n"] == "<script>alert(1)</script>", "giữ nguyên văn nội dung có HTML")
        check(c["l"] == "", "link bài gốc không phải http(s) -> rỗng")
        check(tin[2]["n"] == "" and tin[2]["f"] == [], "nội dung/đính kèm trống -> chuỗi rỗng/danh sách rỗng")
        check(kq["cap_nhat"] == "2026-12-15 20:17", "cap_nhat = Thời điểm cào lớn nhất")
        check(set(a) == {"d", "c", "t", "n", "f", "l"}, "mỗi tin chỉ có các khóa d,c,t,n,f,l")


def test_nfc():
    import unicodedata
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "tin_2026-12.xlsx"
        nfd = unicodedata.normalize("NFD", "Thị trường")
        tao_excel(p, [["Chứng khoán X", "", nfd, datetime(2026, 12, 1), "https://x/n", nfd, "", None]])
        t = x.doc_file(p)[0]
        check(t["t"] == "Thị trường" and t["n"] == "Thị trường" and len(t["t"]) == 10,
              "chữ tách dấu (NFD) được đưa về NFC")


def test_sai_tieu_de():
    with tempfile.TemporaryDirectory() as td:
        p = Path(td) / "tin_2026-12.xlsx"
        tao_excel(p, [], cot=["Công ty", "Tiêu đề"])
        try:
            x.doc_file(p)
            check(False, "dòng tiêu đề sai phải báo lỗi")
        except ValueError as e:
            check("tin_2026-12.xlsx" in str(e), "dòng tiêu đề sai -> ValueError có tên file")


def test_cli():
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        du_lieu_mau(td)
        ra = td / "ra" / "data.json"
        r = subprocess.run([sys.executable, str(ROOT / "scripts/xuat_du_lieu.py"), str(td), str(ra)],
                           capture_output=True, text=True)
        check(r.returncode == 0, "CLI chạy thành công")
        check("Đã xuất 3 tin từ 2 file" in r.stdout, "CLI in số tin và số file")
        raw = ra.read_text(encoding="utf-8")
        check("bản mới" in raw, "JSON ghi tiếng Việt nguyên dạng (ensure_ascii=False)")
        check(len(json.loads(raw)["tin"]) == 3, "JSON đọc lại được")
        rong = td / "rong"
        rong.mkdir()
        r = subprocess.run([sys.executable, str(ROOT / "scripts/xuat_du_lieu.py"), str(rong), str(ra)],
                           capture_output=True, text=True)
        check(r.returncode == 1, "không có file Excel nào -> exit 1")


def chay_cli(td: Path):
    ra = td / "ra" / "data.json"
    r = subprocess.run([sys.executable, str(ROOT / "scripts/xuat_du_lieu.py"), str(td), str(ra)],
                       capture_output=True, text=True)
    return r, ra


def test_ma():
    with tempfile.TemporaryDirectory() as td:
        td = Path(td)
        du_lieu_mau(td)
        r, ra = chay_cli(td)
        check(r.returncode == 0 and json.loads(ra.read_text(encoding="utf-8"))["ma"] == {},
              "không có cong_ty.json -> ma = {}")
        cf = td / "cong_ty.json"
        cf.write_text(json.dumps({"Chứng khoán A": "aa"}, ensure_ascii=False), encoding="utf-8")
        r, ra = chay_cli(td)
        check(json.loads(ra.read_text(encoding="utf-8"))["ma"] == {"Chứng khoán A": "aa"}, "file hợp lệ -> ma đúng")
        for xau in ["[1,2]", "{hong", "\"chuoi\""]:
            cf.write_text(xau, encoding="utf-8")
            r, ra = chay_cli(td)
            check(r.returncode == 0 and json.loads(ra.read_text(encoding="utf-8"))["ma"] == {},
                  f"cong_ty.json {xau!r} -> ma = {{}}, CLI vẫn thành công")
            check("cong_ty.json" in r.stderr, "có cảnh báo ra stderr")
        cf.write_text(json.dumps({"A": "aa", "B": 5, "C": None, "D": "dd"}), encoding="utf-8")
        r, ra = chay_cli(td)
        check(json.loads(ra.read_text(encoding="utf-8"))["ma"] == {"A": "aa", "D": "dd"},
              "giá trị không phải chuỗi -> chỉ giữ cặp chuỗi")


if __name__ == "__main__":
    test_ma()
    test_gop()
    test_nfc()
    test_sai_tieu_de()
    test_cli()
    print(f"Tất cả {passed} kiểm tra OK")
