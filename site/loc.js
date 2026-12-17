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

// Dấu thanh (dạng tách NFD): huyền, sắc, hỏi, ngã, nặng
const _THANH = /^[\u0300\u0301\u0309\u0303\u0323]$/;
// Tiếng kết thúc bằng oa/oe/uy (không phụ âm cuối, uy không sau "q") -> thêm kiểu đặt dấu còn lại:
// "hòa" <-> "hoà", "khỏe" <-> "khoẻ", "ủy" <-> "uỷ". "hoàn", "khuyến", "quý" giữ nguyên.
function _cacKieuDau(t) {
  const ky = [...t];
  const n = ky.length;
  if (n < 2) return [t];
  const [b1, d1] = _tach(ky[n - 2]);
  const [b2, d2] = _tach(ky[n - 1]);
  const cap = b1 + b2;
  if (cap !== "oa" && cap !== "oe" && cap !== "uy") return [t];
  if (cap === "uy" && ky[n - 3] === "q") return [t];
  if (!!d1 === !!d2) return [t]; // không có dấu thanh, hoặc dấu lạ
  const dau = d1 || d2;
  const moi = d1 ? b1 + (b2 + dau).normalize("NFC") : (b1 + dau).normalize("NFC") + b2;
  return [t, ky.slice(0, n - 2).join("") + moi];
}
// 1 ký tự -> [chữ gốc không dấu, dấu thanh hoặc ""]; có dấu khác (mũ, móc, trăng) -> chữ gốc lạ
function _tach(ch) {
  const nfd = ch.normalize("NFD");
  const dau = nfd.slice(1);
  if (dau && !_THANH.test(dau)) return [ch, ""];
  return [nfd[0], dau];
}

// 1 tiếng -> mẫu regex: có dấu thì khớp đúng chữ (kể cả kiểu đặt dấu cũ/mới); không dấu thì khớp mọi biến thể dấu.
function _mauTieng(t) {
  if (boDau(t) !== t) {
    const ds = _cacKieuDau(t);
    return ds.length === 1 ? _thoat(t) : "(?:" + ds.map(_thoat).join("|") + ")";
  }
  let r = "";
  for (const ch of t) r += _BIEN_THE[ch] ? "[" + _BIEN_THE[ch] + "]" : _thoat(ch);
  return r;
}

const _boNho = new Map();
const _PHAY_SO = "\uE000"; // ký tự tạm thay dấu phẩy giữa hai chữ số ("1,5 tỷ" là 1 cụm)
// "a b, c" -> [regex cụm "a b", regex cụm "c"]. Mỗi cụm khớp liền, nguyên tiếng.
// Không dùng lookbehind (Safari < 16.4 báo lỗi cú pháp): nhóm 1 = đầu chuỗi hoặc ký tự ngăn cách,
// nhóm 2 = cụm. Vị trí cụm = r.index + r[1].length.
export function tachCum(s) {
  const khoa = s || "";
  let kq = _boNho.get(khoa);
  if (kq) return kq;
  kq = khoa.normalize("NFC").replace(/(\d),(?=\d)/g, "$1" + _PHAY_SO).split(",")
    .map((c) => c.replaceAll(_PHAY_SO, ",").toLowerCase().split(/\s+/).filter(Boolean))
    .filter((c) => c.length)
    .map((c) => new RegExp("(^|[^\\p{L}\\p{N}])(" + c.map(_mauTieng).join("\\s+") + ")(?![\\p{L}\\p{N}])", "giu"));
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
    if (r) return r.index + r[1].length;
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
    for (const r of text.matchAll(m)) {
      const dau = r.index + r[1].length; // bỏ ký tự ngăn cách đứng trước cụm
      danh.fill(1, dau, dau + r[2].length);
    }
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

// Tên hiện thay cho tên trong dữ liệu (dữ liệu cào về giữ nguyên, tìm theo id vẫn được).
// Chứng khoán Việt (vietsc.vn) chưa lên sàn; "VSC" trùng mã cổ phiếu Viconship (HOSE) -> bỏ.
const TEN_HIEN = { "Chứng khoán Việt (VSC)": "Chứng khoán Việt" };

export function tenHien(c) {
  const k = _nfc(c);
  return Object.hasOwn(TEN_HIEN, k) ? TEN_HIEN[k] : c;
}

// Nhãn gọn: bỏ tiền tố "Chứng khoán " (tên đầy đủ vẫn ở title). Tên trong TEN_HIEN giữ nguyên
// (gọn "Chứng khoán Việt" thành "Việt" thì khó hiểu).
export function tenGon(c) {
  const h = tenHien(c);
  if (h !== c) return h;
  return c.replace(/^(Công ty )?(CP |Cổ phần )?Chứng khoán\s+/i, "") || c;
}

// Mã cổ phiếu trên sàn (HOSE/HNX/UPCoM), theo id công ty trong cong_ty.json. id là mã của trang nguồn,
// thường khác mã cổ phiếu (vdsc -> VDS, fpts -> FTS, tcbs -> TCX...), nên tìm theo mã cổ phiếu cần bảng này.
// Chỉ ghi công ty đã niêm yết / đăng ký giao dịch. Công ty mới lên sàn: thêm một dòng.
export const MA_CK = {
  aas: "AAS", abs: "ABW", agriseco: "AGR", apec: "APS", apg: "APG", bmsc: "BMS", bsc: "BSI",
  bvsc: "BVS", dnse: "DSE", dsc: "DSC", eves: "EVS", fpts: "FTS", haseco: "HAC", hbse: "HBS",
  kafi: "KAI", mbs: "MBS", phs: "PHS", psi: "PSI", ssi: "SSI", tcbs: "TCX", tps: "ORS",
  vbse: "CTS", vdsc: "VDS", vfs: "VFS", vietcap: "VCI", vpbanks: "VPX", vps: "VCK", wss: "WSS",
};

// Mã cổ phiếu theo id trang nguồn ("vdsc" -> "VDS"). Chưa lên sàn -> "".
const _ck = (id) => {
  const k = typeof id === "string" ? id.toLowerCase() : "";
  return Object.hasOwn(MA_CK, k) ? MA_CK[k] : "";
};

// Mã để tìm công ty: chỉ mã cổ phiếu. Không dùng id trang nguồn: id "vsc" của Chứng khoán Việt
// (chưa lên sàn) trùng mã cổ phiếu Viconship. Công ty chưa lên sàn -> "" (tìm bằng tên).
export function maTim(id) {
  return _ck(id);
}

// Mã CK để hiện cạnh tên công ty trong danh sách. Tên gọn đã có mã đó (nguyên chữ) -> "" (khỏi lặp:
// "SSI", "MB (MBS)"). Chưa lên sàn -> "".
export function maHien(ten, id) {
  const ck = _ck(id);
  if (!ck) return "";
  return new RegExp("(^|[^\\p{L}\\p{N}])" + ck + "(?![\\p{L}\\p{N}])", "iu").test(tenGon(_nfc(ten))) ? "" : ck;
}

// Mỗi cụm phải khớp tên đang hiện (tenHien) HOẶC mã cổ phiếu. Không có cụm -> true.
export function khopCongTy(ten, ma, cacMau) {
  const tenNfc = _nfc(tenHien(ten));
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
