"""Chuyển các file data/tin_YYYY-MM.xlsx thành 1 file JSON cho trang web.

Cách chạy:  python3 scripts/xuat_du_lieu.py <thu_muc_data> <file_ra>
"""
import json
import sys
import unicodedata
from datetime import date, datetime
from pathlib import Path

from openpyxl import load_workbook

SHEET = "Tin tức"
# Phải khớp COLUMNS trong engine/storage.py của repo cào tin
COT = ["Công ty", "Danh mục", "Tiêu đề", "Ngày đăng", "Link", "Nội dung", "Link đính kèm", "Thời điểm cào"]


def _chu(v) -> str:
    # NFC: một số web lưu chữ có dấu dạng tách rời (NFD), làm tìm kiếm không dấu bị trượt
    return "" if v is None else unicodedata.normalize("NFC", str(v)).strip()


def _la_link(s: str) -> bool:
    return s.startswith("http://") or s.startswith("https://")


def _ngay(v) -> str:
    if isinstance(v, (datetime, date)):
        return v.strftime("%Y-%m-%d")
    s = _chu(v)
    if len(s) >= 10 and s[4] == "-" and s[7] == "-":
        return s[:10]
    return ""


def _dinh_kem(v) -> list:
    ds = []
    for dong in _chu(v).split("\n"):
        dong = dong.strip()
        if dong and _la_link(dong) and dong not in ds:
            ds.append(dong)
    return ds


def doc_file(path: Path) -> list:
    """Đọc sheet "Tin tức" của 1 file Excel, trả danh sách tin (kèm "cao" = Thời điểm cào)."""
    wb = load_workbook(path, read_only=True)
    try:
        if SHEET not in wb.sheetnames:
            raise ValueError(f"{path.name}: không có sheet '{SHEET}'")
        dong = wb[SHEET].iter_rows(values_only=True)
        tieu_de = list(next(dong, []) or [])[:len(COT)]
        if tieu_de != COT:
            raise ValueError(f"{path.name}: dòng tiêu đề không đúng {tieu_de}, cần {COT}")
        ds = []
        for r in dong:
            r = list(r) + [None] * (len(COT) - len(r))
            cong_ty, _, tieu, ngay, link, noi_dung, dinh_kem, cao = r[:len(COT)]
            if not _chu(cong_ty) or not _chu(tieu):
                continue
            link = _chu(link)
            ds.append({
                "d": _ngay(ngay), "c": _chu(cong_ty), "t": _chu(tieu), "n": _chu(noi_dung),
                "f": _dinh_kem(dinh_kem), "l": link if _la_link(link) else "",
                "cao": cao if isinstance(cao, datetime) else None,
            })
        return ds
    finally:
        wb.close()


def gop(cac_file: list) -> dict:
    """Gộp nhiều file tháng: bỏ tin trùng (công ty + link), sắp mới nhất trước."""
    tin, da_co, cao_max = [], set(), None
    for path in sorted(cac_file, key=lambda p: p.name, reverse=True):  # tháng mới trước
        for t in doc_file(path):
            cao = t.pop("cao")
            if cao and (cao_max is None or cao > cao_max):
                cao_max = cao
            khoa = (t["c"], t["l"]) if t["l"] else (t["c"], t["t"], t["d"])
            if khoa in da_co:
                continue
            da_co.add(khoa)
            tin.append(t)
    co_ngay = sorted((t for t in tin if t["d"]), key=lambda t: t["d"], reverse=True)  # sort ổn định
    return {
        "cap_nhat": cao_max.strftime("%Y-%m-%d %H:%M") if cao_max else "",
        "tin": co_ngay + [t for t in tin if not t["d"]],
    }


def doc_ma(thu_muc: Path) -> dict:
    """Đọc cong_ty.json (tên công ty -> id). Thiếu/hỏng -> {} (web vẫn chạy, chỉ tìm theo tên)."""
    f = thu_muc / "cong_ty.json"
    if not f.is_file():
        return {}
    try:
        du = json.loads(f.read_text(encoding="utf-8"))
    except (ValueError, OSError) as e:
        print(f"Cảnh báo: bỏ qua {f.name}: {e}", file=sys.stderr)
        return {}
    if not isinstance(du, dict):
        print(f"Cảnh báo: bỏ qua {f.name}: không phải object", file=sys.stderr)
        return {}
    kq = {_chu(k): _chu(v) for k, v in du.items() if isinstance(k, str) and isinstance(v, str)}
    if len(kq) != len(du):
        print(f"Cảnh báo: {f.name} có cặp không phải chuỗi, đã bỏ", file=sys.stderr)
    return kq


def main(argv: list) -> int:
    if len(argv) != 2:
        print("Cách dùng: python3 scripts/xuat_du_lieu.py <thu_muc_data> <file_ra>", file=sys.stderr)
        return 2
    thu_muc, ra = Path(argv[0]), Path(argv[1])
    cac_file = sorted(thu_muc.glob("tin_*.xlsx"))
    if not cac_file:
        print(f"Lỗi: không có file tin_*.xlsx nào trong {thu_muc}", file=sys.stderr)
        return 1
    kq = gop(cac_file)
    kq["ma"] = doc_ma(thu_muc)
    ra.parent.mkdir(parents=True, exist_ok=True)
    ra.write_text(json.dumps(kq, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Đã xuất {len(kq['tin'])} tin từ {len(cac_file)} file -> {ra}")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
