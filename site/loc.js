// Hàm thuần cho việc lọc/tìm tin (không đụng DOM, test được bằng Node).

// Bỏ dấu tiếng Việt, chữ thường, đ -> d. Giữ nguyên độ dài chuỗi (từng ký tự -> đúng 1 ký tự)
// để vị trí tìm thấy trên chuỗi đã bỏ dấu trùng vị trí trên chuỗi gốc (dùng khi tô sáng).
const _cache = new Map();
function _boDauKyTu(ch) {
  let r = _cache.get(ch);
  if (r === undefined) {
    if (ch === "đ" || ch === "Đ") r = "d";
    else {
      const base = ch.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
      r = base.length === 1 ? base : ch.toLowerCase().length === 1 ? ch.toLowerCase() : ch;
    }
    _cache.set(ch, r);
  }
  return r;
}

export function boDau(s) {
  let out = "";
  for (let i = 0; i < s.length; i++) out += _boDauKyTu(s[i]);
  return out;
}

const _BIEN_THE = {
  a: "aàáảãạăằắẳẵặâầấẩẫậ",
  e: "eèéẻẽẹêềếểễệ",
  i: "iìíỉĩị",
  o: "oòóỏõọôồốổỗộơờớởỡợ",
  u: "uùúủũụưừứửữự",
  y: "yỳýỷỹỵ",
  d: "dđ",
};
const _thoat = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// 1 tiếng -> mẫu regex: có dấu thì khớp đúng chữ; không dấu thì khớp mọi biến thể dấu.
function _mauTieng(t) {
  if (boDau(t) !== t) return _thoat(t);
  let r = "";
  for (const ch of t) r += _BIEN_THE[ch] ? "[" + _BIEN_THE[ch] + "]" : _thoat(ch);
  return r;
}

const _boNho = new Map();
// "a b, c" -> [regex cụm "a b", regex cụm "c"]. Mỗi cụm khớp liền, nguyên tiếng.
export function tachCum(s) {
  const khoa = s || "";
  let kq = _boNho.get(khoa);
  if (kq) return kq;
  kq = khoa.normalize("NFC").split(",").map((c) => c.toLowerCase().split(/\s+/).filter(Boolean))
    .filter((c) => c.length)
    .map((c) => new RegExp("(?<![\\p{L}\\p{N}])" + c.map(_mauTieng).join("\\s+") + "(?![\\p{L}\\p{N}])", "giu"));
  _boNho.set(khoa, kq);
  return kq;
}

export function coDuCum(text, cacMau) {
  return cacMau.every((m) => { m.lastIndex = 0; return m.test(text); });
}

export function viTriDau(text, cacMau) {
  for (const m of cacMau) {
    m.lastIndex = 0;
    const r = m.exec(text);
    if (r) return r.index;
  }
  return -1;
}

// Gọi 1 lần lúc tải: đưa chữ về NFC.
const _nfc = (s) => (s || "").normalize("NFC");
export function chuanBi(ds) {
  return ds.map((x) => ({ ...x, c: _nfc(x.c), t: _nfc(x.t), n: _nfc(x.n) }));
}

// boLoc: {tieuDe, noiDung, tu, den, congTy[]}. Mọi bộ lọc kết hợp bằng VÀ.
export function khop(tin, boLoc, boQuaCongTy = false) {
  if (!coDuCum(tin.t, tachCum(boLoc.tieuDe))) return false;
  if (!coDuCum(tin.n, tachCum(boLoc.noiDung))) return false;
  if (boLoc.tu || boLoc.den) {
    if (!tin.d) return false;
    if (boLoc.tu && tin.d < boLoc.tu) return false;
    if (boLoc.den && tin.d > boLoc.den) return false;
  }
  if (!boQuaCongTy && boLoc.congTy.length && !boLoc.congTy.includes(tin.c)) return false;
  return true;
}

export function loc(ds, boLoc) {
  return ds.filter((t) => khop(t, boLoc));
}

// Số tin của từng công ty, tính với mọi bộ lọc trừ bộ lọc công ty.
export function demCongTy(ds, boLoc) {
  const m = new Map();
  for (const t of ds) if (khop(t, boLoc, true)) m.set(t.c, (m.get(t.c) || 0) + 1);
  return m;
}

export function ngayMacDinh(ds, homNay) {
  let ganNhat = "";
  for (const t of ds) {
    if (t.d === homNay) return { ngay: homNay, laHomNay: true };
    if (t.d && t.d <= homNay && t.d > ganNhat) ganNhat = t.d;
  }
  return { ngay: ganNhat, laHomNay: false };
}

export function homNayVN(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Ho_Chi_Minh" }).format(now);
}

function _ngayHopLe(s) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return "";
  const d = new Date(s + "T00:00:00Z");
  return !isNaN(d) && d.toISOString().slice(0, 10) === s ? s : "";
}

const _THAM_SO = ["td", "nd", "tu", "den", "ct"];

// Đọc bộ lọc từ URL. Không có tham số nào hợp lệ -> null (dùng mặc định).
export function docURL(search, dsCongTy) {
  const p = new URLSearchParams(search);
  if (!_THAM_SO.some((k) => p.has(k))) return null;
  return {
    tieuDe: p.get("td") || "",
    noiDung: p.get("nd") || "",
    tu: _ngayHopLe(p.get("tu") || ""),
    den: _ngayHopLe(p.get("den") || ""),
    congTy: p.getAll("ct").filter((c) => dsCongTy.includes(c)),
  };
}

export function ghiURL(boLoc) {
  const p = new URLSearchParams();
  if (boLoc.tieuDe) p.set("td", boLoc.tieuDe);
  if (boLoc.noiDung) p.set("nd", boLoc.noiDung);
  if (boLoc.tu) p.set("tu", boLoc.tu);
  if (boLoc.den) p.set("den", boLoc.den);
  for (const c of boLoc.congTy) p.append("ct", c);
  return p.toString();
}

// Chia text thành đoạn để tô sáng các cụm khớp. Nối các s lại = text.
export function toSang(text, cacMau) {
  if (!text || !cacMau.length) return [{ s: text, hl: false }];
  const danh = new Uint8Array(text.length);
  for (const m of cacMau) {
    m.lastIndex = 0; // matchAll chép lastIndex từ mẫu dùng chung
    for (const r of text.matchAll(m)) danh.fill(1, r.index, r.index + r[0].length);
  }
  const kq = [];
  let dau = 0;
  for (let i = 1; i <= text.length; i++) {
    if (i === text.length || danh[i] !== danh[dau]) {
      kq.push({ s: text.slice(dau, i), hl: danh[dau] === 1 });
      dau = i;
    }
  }
  return kq;
}

export function tenTep(url) {
  let ten = "";
  try {
    ten = new URL(url).pathname.split("/").pop();
  } catch {
    ten = String(url).split("/").pop();
  }
  try {
    ten = decodeURIComponent(ten);
  } catch {
    /* mã % lỗi: giữ nguyên */
  }
  return ten || "Tệp đính kèm";
}

export function ngayVN(d) {
  if (!d) return "Không rõ ngày";
  const [y, m, n] = d.split("-");
  return `${n}/${m}/${y}`;
}

// Nhãn gọn: bỏ tiền tố "Chứng khoán " (tên đầy đủ vẫn ở title)
export function tenGon(c) {
  return c.replace(/^(Công ty )?(CP |Cổ phần )?Chứng khoán\s+/i, "") || c;
}

// Mỗi cụm phải khớp tên HOẶC mã công ty. Không có cụm -> true.
export function khopCongTy(ten, ma, cacMau) {
  const tenNfc = _nfc(ten);
  const maNfc = _nfc(ma);
  return cacMau.every((m) => {
    m.lastIndex = 0;
    if (m.test(tenNfc)) return true;
    m.lastIndex = 0;
    return maNfc !== "" && m.test(maNfc);
  });
}

// Đang chọn trước, rồi nhiều tin trước, cùng số tin thì theo tên. Không đổi mảng vào.
export function sapCongTy(ds, dem, chon) {
  return [...ds].sort((a, b) => {
    const ca = chon.includes(a) ? 0 : 1;
    const cb = chon.includes(b) ? 0 : 1;
    if (ca !== cb) return ca - cb;
    const d = (dem.get(b) || 0) - (dem.get(a) || 0);
    return d || tenGon(a).localeCompare(tenGon(b), "vi");
  });
}
