// Nối DOM với các hàm lọc trong loc.js. Mọi dữ liệu từ Excel chỉ đưa vào trang bằng textContent.
import {
  tachCum, viTriDau, tenGon, tenHien, khopCongTy, sapCongTy, maTim, maHien,
  chuanBi, loc, demCongTy, ngayMacDinh, homNayVN, docURL, ghiURL, toSang, tenTep, ngayVN,
} from "./loc.js";
import { LOAI_LOI, taoPayload, kiemTra, gui } from "./bao_loi.js";
import { WEB3FORMS_KEY } from "./cau_hinh.js";
import {
  KHOA_NHOM, DAI_TEN, docNhom, ghiNhom, kiemTraNhom, conLai, trangThai, batNhom, tatNhom, demNhom,
} from "./nhom.js";

const MOI_LAN = 100;
const $ = (id) => document.getElementById(id);
const el = {
  capNhat: $("cap-nhat"), td: $("td"), nd: $("nd"), tu: $("tu"), den: $("den"), nhanh: $("nhanh"),
  timCt: $("tim-ct"), dsCt: $("ds-ct"), xoa: $("xoa-loc"), baoLoi: $("bao-loi"),
  soTin: $("so-tin"), thongBao: $("thong-bao"), dsTin: $("ds-tin"), doc: $("doc"),
  tabCt: $("tab-ct"), tabCongTy: $("tab-cong-ty"), tabNhom: $("tab-nhom"), soChon: $("so-chon"), soNhom: $("so-nhom"),
  pnCongTy: $("pn-cong-ty"), pnNhom: $("pn-nhom"),
};
const S = {
  ds: [], ma: {}, ck: {}, dsCongTy: [], ketQua: [], chon: null, soHien: MOI_LAN, boLoc: rong(), baoChung: false,
  dem: new Map(), // số tin từng công ty ở lần capNhat gần nhất (gõ ô tìm công ty không đếm lại)
  vuaBamChuot: false, // thao tác gần nhất là chuột (pointerdown) hay bàn phím (keydown)
  boCongTy: new Set(), // = dsCongTy, để tra nhanh
  tab: "cong-ty", // tab đang mở ở mục công ty: "cong-ty" | "nhom"
  nhom: [], // nhóm công ty tự tạo, lưu trong localStorage
  sua: null, // đang tạo/sửa nhóm: {id, chon: Set, thuTu[], tu}
  hoiXoa: null, // id nhóm đang hỏi "Xóa nhóm…?"
};
const KHOA_TAB = "ctck-tab-cong-ty";

// ---------- chuyển động: chỉ transform/opacity, không chạy khi thao tác bằng bàn phím ----------
const EASE_OUT = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_IO = "cubic-bezier(0.77, 0, 0.175, 1)";
const TRE_VAO = [0, 40, 75, 105, 130, 150, 165, 180]; // ms, giãn không đều, tối đa 180ms
const giamCD = matchMedia("(prefers-reduced-motion: reduce)");
const MO_VAO = [{ opacity: 0 }, { opacity: 1 }];

function rong() {
  return { tieuDe: "", noiDung: "", tu: "", den: "", congTy: [] };
}

// ---------- tiện ích DOM ----------
function tao(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
function icon(ten) {
  const ns = "http://www.w3.org/2000/svg";
  const svg = document.createElementNS(ns, "svg");
  svg.setAttribute("class", "ic");
  svg.setAttribute("aria-hidden", "true");
  const use = document.createElementNS(ns, "use");
  use.setAttribute("href", "#i-" + ten);
  svg.append(use);
  return svg;
}
function nutIcon(ten, nhan, viec) {
  const b = tao("button", "nut-ic");
  b.type = "button";
  b.dataset.viec = viec;
  b.setAttribute("aria-label", nhan);
  b.title = nhan;
  b.append(icon(ten));
  return b;
}
// Vẽ lại một vùng mà không làm mất con trỏ bàn phím: tìm lại phần tử đang focus theo data-khoa.
// Focus bằng bàn phím thì cuộn tới phần tử (danh sách có thể đổi thứ tự); bằng chuột thì giữ nguyên chỗ cuộn.
function giuFocus(vung, ve) {
  const dang = document.activeElement;
  const khoa = dang && vung.contains(dang) ? dang.dataset.khoa : null;
  const banPhim = !!khoa && dang.matches(":focus-visible");
  ve();
  if (khoa) vung.querySelector(`[data-khoa="${CSS.escape(khoa)}"]`)?.focus({ preventScroll: !banPhim });
}
function focusKhoa(vung, khoa) {
  vung.querySelector(`[data-khoa="${CSS.escape(khoa)}"]`)?.focus();
}
// localStorage có thể bị chặn (chế độ riêng tư, chính sách trình duyệt): không để lỗi làm hỏng trang
function docLuu(khoa) {
  try { return localStorage.getItem(khoa); } catch { return null; }
}
function ghiLuu(khoa, giaTri) {
  try { localStorage.setItem(khoa, giaTri); return true; } catch { return false; }
}
function toSangVao(cha, text, cacMau) {
  for (const doan of toSang(text, cacMau)) {
    cha.append(doan.hl ? tao("mark", "", doan.s) : document.createTextNode(doan.s));
  }
  return cha;
}
function laLink(u) {
  return /^https?:\/\//i.test(u || "");
}
function nhanCongTy(c) {
  const e = tao("span", "co", tenGon(c));
  e.title = tenHien(c);
  return e;
}
// Chạy 1 hiệu ứng WAAPI, hủy hiệu ứng cũ trên cùng phần tử (bấm nhanh liên tiếp không chồng nhau)
function chay(e, khung, ms, easing = EASE_OUT) {
  for (const a of e.getAnimations()) a.cancel();
  return e.animate(khung, { duration: ms, easing });
}
// Lấy rồi xóa cờ "vừa bấm chuột": change từ bàn phím (phím cách, gõ ngày) không có chuyển động
function boiChuot() {
  const c = S.vuaBamChuot;
  S.vuaBamChuot = false;
  return c;
}
// Tin hiện lần lượt (lần đầu mở trang, "Xem thêm"); giảm chuyển động: CSS đổi sang chỉ mờ dần
function hienLanLuot(cacTin, toiDa = TRE_VAO.length) {
  cacTin.slice(0, toiDa).forEach((b, i) => {
    b.classList.add("vao");
    b.style.animationDelay = TRE_VAO[Math.min(i, TRE_VAO.length - 1)] + "ms";
  });
}
function soVN(n) {
  return n.toLocaleString("vi-VN");
}
function congNgay(d, soNgay) {
  const t = new Date(d + "T00:00:00Z");
  t.setUTCDate(t.getUTCDate() + soNgay);
  return t.toISOString().slice(0, 10);
}

// ---------- trích nội dung: đoạn quanh từ khóa đầu tiên ----------
function trich(tin, cacMau) {
  const n = tin.n || "";
  const i = viTriDau(n, cacMau);
  const dau = i > 0 ? Math.max(0, i - 60) : 0;
  const s = n.slice(dau, dau + 260).replace(/\s+/g, " ").trim();
  return (dau > 0 ? "…" : "") + s;
}

// ---------- vẽ bộ lọc ----------
function dienO() {
  el.td.value = S.boLoc.tieuDe;
  el.nd.value = S.boLoc.noiDung;
  el.tu.value = S.boLoc.tu;
  el.den.value = S.boLoc.den;
}

function khoangNhanh(loai) {
  const hn = homNayVN();
  if (loai === "hom-nay") return [hn, hn];
  if (loai === "7") return [congNgay(hn, -6), hn];
  if (loai === "30") return [congNgay(hn, -29), hn];
  return [hn.slice(0, 8) + "01", hn];
}

function veNhanh() {
  for (const b of el.nhanh.querySelectorAll("button")) {
    const [tu, den] = khoangNhanh(b.dataset.nhanh);
    b.setAttribute("aria-pressed", String(S.boLoc.tu === tu && S.boLoc.den === den));
  }
}

// Tên gọn + mã CK (nếu có và tên chưa có sẵn) cho một dòng công ty trong danh sách
function tenCongTy(c) {
  const ck = S.ck[c];
  return ck ? [tao("span", "", tenGon(c)), tao("b", "ck", ck)] : [tao("span", "", tenGon(c))];
}
const tieuDeCongTy = (c) => (S.ck[c] ? tenHien(c) + " · mã CK " + S.ck[c] : tenHien(c));

function veCongTy() {
  giuFocus(el.dsCt, veCongTyNgay);
}
function veCongTyNgay() {
  const dem = S.dem;
  const mau = tachCum(el.timCt.value);
  el.dsCt.replaceChildren();
  let co = 0;
  for (const c of sapCongTy(S.dsCongTy, dem, S.boLoc.congTy)) {
    const chon = S.boLoc.congTy.includes(c);
    if (mau.length && !chon && !khopCongTy(c, S.ma[c] || "", mau)) continue;
    const so = dem.get(c) || 0;
    const nhan = tao("label", "ct" + (so ? "" : " rong"));
    const hop = tao("input");
    hop.type = "checkbox";
    hop.checked = chon;
    hop.value = c;
    hop.dataset.khoa = "ct:" + c;
    nhan.append(hop, ...tenCongTy(c), tao("small", "", soVN(so)));
    nhan.title = tieuDeCongTy(c);
    el.dsCt.append(nhan);
    co++;
  }
  if (!co) el.dsCt.append(tao("p", "ct-trong", "Không có công ty phù hợp"));
}

// FLIP: đo vị trí cũ (kể cả đang trượt dở) trước khi vẽ lại danh sách công ty
function doViTriCongTy() {
  const m = new Map();
  for (const nhan of el.dsCt.querySelectorAll("label.ct")) m.set(nhan.firstChild.value, nhan.getBoundingClientRect());
  for (const a of el.dsCt.getAnimations({ subtree: true })) a.cancel();
  return m;
}
// Công ty trượt từ chỗ cũ tới chỗ mới; mục mới hiện thì mờ dần. Giảm chuyển động: chỉ mờ dần
function flipCongTy(viTriCu) {
  for (const nhan of el.dsCt.querySelectorAll("label.ct")) {
    const cu = viTriCu.get(nhan.firstChild.value);
    if (!cu) { nhan.animate(MO_VAO, { duration: 160, easing: EASE_OUT }); continue; }
    const dy = cu.top - nhan.getBoundingClientRect().top;
    if (Math.abs(dy) < 1) continue;
    if (giamCD.matches) nhan.animate(MO_VAO, { duration: 160, easing: EASE_OUT });
    else nhan.animate([{ transform: `translateY(${dy}px)` }, { transform: "none" }], { duration: 220, easing: EASE_IO });
  }
}

// ---------- tab Công ty | Nhóm ----------
function chonTab(tab, { hieuUng = false, focus = false } = {}) {
  S.tab = tab;
  ghiLuu(KHOA_TAB, tab);
  const laNhom = tab === "nhom";
  el.tabCt.dataset.tab = tab;
  el.tabCt.classList.toggle("tuc-thi", !hieuUng); // bàn phím: nền tab nhảy ngay, không trượt
  for (const [nut, pn, bat] of [[el.tabCongTy, el.pnCongTy, !laNhom], [el.tabNhom, el.pnNhom, laNhom]]) {
    nut.setAttribute("aria-selected", String(bat));
    nut.tabIndex = bat ? 0 : -1;
    pn.hidden = !bat;
  }
  if (hieuUng) chay(laNhom ? el.pnNhom : el.pnCongTy, MO_VAO, 120);
  if (focus) (laNhom ? el.tabNhom : el.tabCongTy).focus();
}

function veSoTab() {
  el.soChon.textContent = S.boLoc.congTy.length ? soVN(S.boLoc.congTy.length) : "";
  el.soChon.title = S.boLoc.congTy.length ? S.boLoc.congTy.length + " công ty đang chọn" : "";
  el.soNhom.textContent = S.nhom.length ? soVN(S.nhom.length) : "";
}

// ---------- nhóm: danh sách ----------
function veNhom() {
  giuFocus(el.pnNhom, () => {
    el.pnNhom.replaceChildren();
    if (S.nhom.length) {
      const ds = tao("div", "ds-nh");
      ds.setAttribute("role", "group");
      ds.setAttribute("aria-label", "Chọn nhóm");
      for (const n of S.nhom) ds.append(dongNhom(n));
      el.pnNhom.append(ds);
    } else {
      const t = tao("div", "nh-trong");
      t.append(tao("b", "", "Chưa có nhóm nào"),
        tao("span", "", "Gom các công ty bạn hay theo dõi vào một nhóm để lọc cả nhóm bằng một lần bấm."));
      el.pnNhom.append(t);
    }
    const nut = tao("button", "tao-nhom");
    nut.type = "button";
    nut.dataset.viec = "tao";
    nut.dataset.khoa = "tao";
    nut.append(icon("plus"), tao("span", "", "Tạo nhóm mới"));
    el.pnNhom.append(nut, tao("p", "nh-ghi", "Nhóm được lưu trên trình duyệt này."));
  });
}

function dongNhom(n) {
  const dong = tao("div", "nh");
  dong.dataset.id = n.id;
  if (S.hoiXoa === n.id) {
    dong.classList.add("hoi-xoa");
    const hoi = tao("p", "nh-hoi");
    hoi.append("Xóa nhóm ", tao("b", "", n.ten), "?");
    const xoa = tao("button", "nut nguy", "Xóa");
    xoa.type = "button";
    xoa.dataset.viec = "xoa-ok";
    xoa.dataset.khoa = "xoa-ok:" + n.id;
    const huy = tao("button", "nut", "Hủy");
    huy.type = "button";
    huy.dataset.viec = "xoa-huy";
    huy.dataset.khoa = "xoa-huy:" + n.id;
    const hang = tao("div", "nh-hoi-nut");
    hang.append(xoa, huy);
    dong.append(hoi, hang);
    return dong;
  }
  const tt = trangThai(n, S.boLoc.congTy, S.boCongTy);
  const nhan = tao("label", "nh-chon" + (tt === "trong" ? " rong" : ""));
  const hop = tao("input");
  hop.type = "checkbox";
  hop.value = n.id;
  hop.checked = tt === "chon";
  hop.indeterminate = tt === "mot-phan"; // chọn một phần: trình đọc màn hình đọc là "mixed"
  hop.disabled = tt === "trong";
  hop.dataset.khoa = "nh:" + n.id;
  const so = tao("small", "", soVN(demNhom(n, S.dem)));
  so.title = "Số tin khớp bộ lọc";
  nhan.append(hop, tao("span", "nh-ten", n.ten), so);
  nhan.title = n.ten;
  const sua = nutIcon("pen", "Sửa nhóm " + n.ten, "sua");
  sua.dataset.khoa = "sua:" + n.id;
  const xoa = nutIcon("trash", "Xóa nhóm " + n.ten, "xoa");
  xoa.dataset.khoa = "xoa:" + n.id;
  const con = conLai(n, S.boCongTy);
  const tv = tao("p", "nh-tv", con.length ? con.map(tenGon).join(", ") : "Không còn công ty nào có tin");
  tv.title = con.map(tenHien).join("\n");
  dong.append(nhan, sua, xoa, tv);
  return dong;
}

function luuNhom(ds) {
  return ghiLuu(KHOA_NHOM, ghiNhom(ds));
}

function batTatNhom(id, chuot) {
  const n = S.nhom.find((x) => x.id === id);
  if (!n) return;
  S.boLoc.congTy = trangThai(n, S.boLoc.congTy, S.boCongTy) === "chon"
    ? tatNhom(S.boLoc.congTy, n, S.nhom, S.boCongTy)
    : batNhom(S.boLoc.congTy, n, S.boCongTy); // chọn một phần -> bấm là chọn đủ
  capNhat({ hieuUng: chuot });
}

function hoiXoaNhom(id, chuot) {
  S.hoiXoa = id;
  veNhom();
  focusKhoa(el.pnNhom, "xoa-huy:" + id); // mặc định là Hủy: bấm Enter hai lần không xóa nhầm
  const dong = el.pnNhom.querySelector(`.nh[data-id="${CSS.escape(id)}"]`);
  if (chuot && dong) chay(dong, MO_VAO, 120);
}

function huyXoaNhom() {
  const id = S.hoiXoa;
  S.hoiXoa = null;
  veNhom();
  if (id) focusKhoa(el.pnNhom, "xoa:" + id);
}

function xoaNhom(id, chuot) {
  const lam = () => {
    S.nhom = S.nhom.filter((n) => n.id !== id);
    S.hoiXoa = null;
    luuNhom(S.nhom);
    veNhom();
    veSoTab();
    if (!chuot) focusKhoa(el.pnNhom, "tao");
  };
  const dong = el.pnNhom.querySelector(`.nh[data-id="${CSS.escape(id)}"]`);
  if (!chuot || !dong) return lam();
  // Bấm chuột: dòng mờ đi 150ms rồi mới gỡ
  dong.style.pointerEvents = "none";
  dong.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: EASE_OUT, fill: "forwards" }).onfinish = lam;
}

// ---------- nhóm: tạo / sửa (mở ngay trong cột lọc, không dùng hộp nổi) ----------
function moSua(id, chuot) {
  const n = id ? S.nhom.find((x) => x.id === id) : null;
  if (id && !n) return;
  // Nhóm mới: điền sẵn các công ty đang chọn ở bộ lọc
  const chon = n ? conLai(n, S.boCongTy) : [...S.boLoc.congTy];
  S.hoiXoa = null;
  // Thứ tự cố định lúc mở (đã chọn lên đầu), tích/bỏ không làm danh sách nhảy chỗ
  S.sua = { id, chon: new Set(chon), thuTu: sapCongTy(S.dsCongTy, new Map(), chon), tu: id ? "sua:" + id : "tao" };
  const f = veSua(n ? n.ten : "");
  if (chuot) {
    chay(f, giamCD.matches ? MO_VAO
      : [{ opacity: 0, transform: "translateY(-8px)" }, { opacity: 1, transform: "none" }], 200);
  }
  f.scrollIntoView({ block: "nearest", behavior: chuot && !giamCD.matches ? "smooth" : "auto" });
  f.elements.ten.focus({ preventScroll: true });
}

function dongSua(chuot) {
  const tu = S.sua?.tu;
  S.sua = null;
  veNhom();
  if (chuot) chay(el.pnNhom, MO_VAO, 120);
  else if (tu) focusKhoa(el.pnNhom, tu);
}

function veSua(ten) {
  const sua = S.sua;
  const f = tao("form", "sua-nhom");
  f.noValidate = true;
  f.setAttribute("aria-label", sua.id ? "Sửa nhóm" : "Tạo nhóm mới");
  f.append(tao("h3", "", sua.id ? "Sửa nhóm" : "Nhóm mới"));

  const oTen = tao("input");
  oTen.name = "ten";
  oTen.maxLength = DAI_TEN;
  oTen.autocomplete = "off";
  oTen.placeholder = "Ví dụ: CTCK hay theo dõi";
  oTen.value = ten;
  const nhanTen = tao("label", "nhan-o", "Tên nhóm");
  nhanTen.append(oTen);

  const dau = tao("div", "sua-dau");
  const demChon = tao("span", "sua-dem");
  demChon.setAttribute("aria-live", "polite");
  dau.append(tao("span", "", "Công ty"), demChon);

  const tim = tao("input");
  tim.type = "search";
  tim.autocomplete = "off";
  tim.placeholder = "Tìm tên hoặc mã CK, vd: TCX";
  tim.setAttribute("aria-label", "Tìm công ty để thêm vào nhóm");
  const oTim = tao("div", "o");
  oTim.append(icon("search"), tim);

  const ds = tao("div", "ds-ct sua-ds");
  ds.setAttribute("role", "group");
  ds.setAttribute("aria-label", "Công ty trong nhóm");

  const tb = tao("p", "tb-gui");
  tb.setAttribute("aria-live", "polite");
  const luu = tao("button", "nut chinh", "Lưu nhóm");
  luu.type = "submit";
  const huy = tao("button", "nut", "Hủy");
  huy.type = "button";
  const nut = tao("div", "nut-form");
  nut.append(luu, huy);
  f.append(nhanTen, dau, oTim, ds, tb, nut);

  const veDem = () => {
    demChon.textContent = sua.chon.size ? soVN(sua.chon.size) + " đã chọn" : "Chưa chọn";
    demChon.classList.toggle("da-chon", sua.chon.size > 0);
  };
  const veDs = () => {
    const mau = tachCum(tim.value);
    ds.replaceChildren();
    let co = 0;
    for (const c of sua.thuTu) {
      if (mau.length && !khopCongTy(c, S.ma[c] || "", mau)) continue;
      const nhan = tao("label", "ct");
      const hop = tao("input");
      hop.type = "checkbox";
      hop.value = c;
      hop.checked = sua.chon.has(c);
      nhan.append(hop, ...tenCongTy(c));
      nhan.title = tieuDeCongTy(c);
      ds.append(nhan);
      co++;
    }
    if (!co) ds.append(tao("p", "ct-trong", "Không có công ty phù hợp"));
  };
  const baoLoi = (loi) => {
    tb.textContent = loi;
    tb.className = "tb-gui" + (loi ? " loi" : "");
  };
  veDem();
  veDs();

  tim.addEventListener("input", veDs);
  ds.addEventListener("change", (e) => {
    const c = e.target.value;
    if (e.target.checked) sua.chon.add(c);
    else sua.chon.delete(c);
    veDem();
    if (sua.chon.size && tb.classList.contains("loi")) baoLoi("");
  });
  oTen.addEventListener("input", () => { if (tb.classList.contains("loi")) baoLoi(""); });
  huy.addEventListener("click", (e) => dongSua(e.detail > 0));
  f.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (e.target === tim && tim.value) return; // Esc trong ô tìm: xóa chữ trước
    e.preventDefault();
    dongSua(false);
  });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    const chuot = boiChuot();
    const tenMoi = oTen.value.trim().replace(/\s+/g, " ");
    const congTy = [...sua.chon].sort((a, b) => tenGon(a).localeCompare(tenGon(b), "vi"));
    const { loi, truong } = kiemTraNhom({ ten: tenMoi, congTy }, S.nhom, sua.id);
    if (loi) {
      baoLoi(loi);
      (truong === "ten" ? oTen : tim).focus();
      return;
    }
    const cu = sua.id ? S.nhom.find((n) => n.id === sua.id) : null;
    const moi = { id: cu ? cu.id : taoId(), ten: tenMoi, congTy };
    const dsMoi = cu ? S.nhom.map((n) => (n === cu ? moi : n)) : [...S.nhom, moi];
    if (!luuNhom(dsMoi)) {
      baoLoi("Không lưu được: trình duyệt đang chặn lưu dữ liệu cho trang này.");
      return;
    }
    // Nhóm đang được chọn trọn vẹn thì bộ lọc đi theo danh sách công ty mới của nhóm
    const dangChon = cu && trangThai(cu, S.boLoc.congTy, S.boCongTy) === "chon";
    S.nhom = dsMoi;
    S.sua = null;
    if (dangChon) {
      S.boLoc.congTy = batNhom(tatNhom(S.boLoc.congTy, cu, dsMoi, S.boCongTy), moi, S.boCongTy);
      capNhat({ hieuUng: chuot });
    } else {
      veNhom();
      veSoTab();
    }
    const dong = el.pnNhom.querySelector(`.nh[data-id="${CSS.escape(moi.id)}"]`);
    if (chuot) { if (dong) chay(dong, MO_VAO, 160); }
    else focusKhoa(el.pnNhom, "nh:" + moi.id);
  });

  el.pnNhom.replaceChildren(f);
  return f;
}

function taoId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

// ---------- vẽ danh sách ----------
function veDanhSach() {
  const kq = S.ketQua;
  el.soTin.replaceChildren(tao("b", "", soVN(kq.length) + " tin"), document.createTextNode(" · mới nhất trước"));
  el.dsTin.replaceChildren();
  if (!kq.length) {
    const t = tao("div", "trong");
    t.append(tao("b", "", "Không có tin phù hợp"),
      tao("span", "", "Thử bỏ bớt bộ lọc ngày hoặc công ty."), tao("br"));
    const nut = tao("button", "xoa", "Xóa tất cả bộ lọc");
    nut.type = "button";
    nut.addEventListener("click", xoaLoc);
    t.append(nut);
    el.dsTin.append(t);
    return;
  }
  const mauTd = tachCum(S.boLoc.tieuDe);
  const mauNd = tachCum(S.boLoc.noiDung);
  for (const [i, tin] of kq.slice(0, S.soHien).entries()) {
    const b = tao("button", "tin");
    b.type = "button";
    b.dataset.i = i;
    if (tin === S.chon) b.setAttribute("aria-current", "true");
    const m = tao("div", "m");
    m.append(nhanCongTy(tin.c), tao("span", "", ngayVN(tin.d)));
    if (tin.f.length) {
      const dk = tao("span", "dk");
      dk.append(icon("clip"), document.createTextNode(String(tin.f.length)));
      dk.title = tin.f.length + " tệp đính kèm";
      m.append(dk);
    }
    b.append(m, toSangVao(tao("div", "t"), tin.t, mauTd));
    const x = trich(tin, mauNd);
    if (x) b.append(toSangVao(tao("div", "x"), x, mauNd));
    el.dsTin.append(b);
  }
  if (kq.length > S.soHien) {
    const them = tao("button", "them", `Xem thêm ${soVN(Math.min(MOI_LAN, kq.length - S.soHien))} tin`);
    them.type = "button";
    them.addEventListener("click", (e) => {
      const tu = S.soHien;
      S.soHien += MOI_LAN;
      veDanhSach();
      if (e.detail > 0) hienLanLuot([...el.dsTin.querySelectorAll("button.tin")].slice(tu));
    });
    el.dsTin.append(them);
  }
}

// ---------- vẽ khung đọc ----------
function veDoc() {
  S.baoChung = false;
  const tin = S.chon;
  el.doc.replaceChildren();
  if (!tin) return;
  const dau = tao("div", "dau");
  dau.append(nhanCongTy(tin.c), tao("span", "", "Ngày đăng " + ngayVN(tin.d)));
  el.doc.append(dau, toSangVao(tao("h2"), tin.t, tachCum(S.boLoc.tieuDe)));
  el.doc.append(toSangVao(tao("div", "than"), tin.n || "(Không có nội dung)", tachCum(S.boLoc.noiDung)));

  const tep = tin.f.filter(laLink);
  if (tep.length) {
    el.doc.append(tao("p", "muc", "Tệp đính kèm"));
    const hop = tao("div", "tep");
    for (const u of tep) {
      const a = tao("a", "nut");
      a.href = u;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.title = u;
      a.append(icon("file"), tao("span", "", tenTep(u)), icon("out"));
      hop.append(a);
    }
    el.doc.append(hop);
  }

  const hd = tao("div", "hanh-dong");
  if (laLink(tin.l)) {
    const a = tao("a", "goc");
    a.href = tin.l;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    a.append(document.createTextNode("Mở bài gốc trên website công ty"), icon("out"));
    hd.append(a);
  }
  const bao = tao("button", "nut bao");
  bao.type = "button";
  bao.append(icon("alert"), tao("span", "", "Báo lỗi tin này"));
  bao.addEventListener("click", (e) => moBaoLoi(tin, e.detail === 0));
  hd.append(bao);
  el.doc.append(hd, tao("div", "vung-bao-loi"), tao("p", "nguon", "Nguồn: website các công ty chứng khoán, chỉ để tham khảo."));
  el.doc.scrollTop = 0;
}

// ---------- báo lỗi: form mở ngay trong khung đọc (không dùng hộp nổi) ----------
// ngay = true: mở bằng bàn phím -> hiện ngay, tự đóng cũng không chuyển động
function taoFormBaoLoi(tin, dong, ngay = false) {
  const f = tao("form", "form-bao-loi" + (ngay ? " tuc-thi" : ""));
  f.noValidate = true;
  f.append(tao("h3", "", tin ? "Báo lỗi tin này" : "Báo lỗi khác"));
  if (tin) {
    const ve = tao("p", "ve-tin");
    ve.append(nhanCongTy(tin.c), document.createTextNode(" " + ngayVN(tin.d) + " · " + tin.t));
    f.append(ve);
  }
  const nhom = tao("fieldset", "loai");
  nhom.append(tao("legend", "", "Lỗi ở"));
  for (const loai of LOAI_LOI) {
    const nhan = tao("label", "chon-loai");
    const r = tao("input");
    r.type = "radio";
    r.name = "loai";
    r.value = loai;
    nhan.append(r, tao("span", "", loai));
    nhom.append(nhan);
  }
  const moTa = tao("textarea");
  moTa.name = "mo_ta";
  moTa.rows = 4;
  moTa.maxLength = 2000;
  moTa.placeholder = "Lỗi cụ thể là gì? Thông tin đúng là gì (nếu bạn biết)?";
  const nhanMoTa = tao("label", "nhan-o", "Mô tả lỗi");
  nhanMoTa.append(moTa);
  const email = tao("input");
  email.type = "email";
  email.name = "email";
  email.autocomplete = "email";
  email.placeholder = "Để chúng tôi hồi âm khi cần";
  const nhanEmail = tao("label", "nhan-o", "Email của bạn (không bắt buộc)");
  nhanEmail.append(email);
  const bay = tao("input", "bay"); // ô bẫy chống spam, người thật không thấy
  bay.type = "checkbox";
  bay.name = "botcheck";
  bay.tabIndex = -1;
  bay.setAttribute("aria-hidden", "true");
  const tb = tao("p", "tb-gui");
  tb.setAttribute("role", "status");
  const nutGui = tao("button", "nut chinh", "Gửi báo lỗi");
  nutGui.type = "submit";
  // Đóng: mờ đi 150ms (nhanh hơn lúc mở) rồi mới gỡ
  let dangDong = false;
  const dongMo = () => {
    if (dangDong) return;
    dangDong = true;
    f.classList.add("dang-dong");
    const a = f.animate([{ opacity: 0 }], { duration: 150, easing: EASE_OUT, fill: "forwards" });
    a.onfinish = () => { if (f.isConnected) dong(); };
  };
  // Đóng ngay, không chuyển động (thao tác bằng bàn phím)
  const dongNgay = () => {
    dangDong = true;
    if (f.isConnected) dong();
  };
  const huy = tao("button", "nut", "Hủy");
  huy.type = "button";
  huy.addEventListener("click", (e) => (e.detail === 0 ? dongNgay() : dongMo()));
  const nut = tao("div", "nut-form");
  nut.append(nutGui, huy);
  f.append(nhom, nhanMoTa, nhanEmail, bay, nut, tb);

  if (!WEB3FORMS_KEY) {
    nutGui.disabled = true;
    tb.textContent = "Chức năng báo lỗi chưa được cấu hình.";
  }
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (dangDong) return;
    const du = { loai: f.loai.value, moTa: moTa.value, email: email.value };
    const loi = kiemTra(du);
    tb.className = "tb-gui";
    if (loi) { tb.textContent = loi; tb.classList.add("loi"); return; }
    nutGui.disabled = true;
    nutGui.textContent = "Đang gửi…";
    const kq = await gui(taoPayload({ key: WEB3FORMS_KEY, tin, ...du, botcheck: bay.checked }));
    nutGui.disabled = false;
    nutGui.textContent = "Gửi báo lỗi";
    tb.textContent = kq.thongBao;
    tb.classList.add(kq.ok ? "thanh-cong" : "loi");
    if (kq.ok) {
      f.reset();
      setTimeout(() => { if (f.isConnected) (ngay ? dongNgay() : dongMo()); }, 2500);
    }
  });
  return f;
}

function moBaoLoi(tin, ngay = false) {
  if (tin) {
    const vung = el.doc.querySelector(".vung-bao-loi");
    if (!vung) return;
    const cu = vung.firstChild;
    if (cu && !cu.classList.contains("dang-dong")) { cu.querySelector("input")?.focus(); return; }
    const f = taoFormBaoLoi(tin, () => f.remove(), ngay);
    vung.replaceChildren(f);
    f.scrollIntoView({ block: "nearest", behavior: ngay || giamCD.matches ? "auto" : "smooth" });
    f.querySelector("input").focus({ preventScroll: true });
    return;
  }
  const dangMo = el.doc.querySelector(".form-bao-loi");
  if (S.baoChung && dangMo && !dangMo.classList.contains("dang-dong")) {
    dangMo.querySelector("input")?.focus();
    return;
  }
  el.doc.replaceChildren();
  S.baoChung = true;
  const lai = tao("button", "nut quay-lai", "← Quay lại tin");
  lai.type = "button";
  lai.addEventListener("click", veDoc);
  const f = taoFormBaoLoi(null, veDoc, ngay);
  el.doc.append(lai, f);
  el.doc.scrollTop = 0;
  f.querySelector("input").focus();
}

// ---------- lọc lại ----------
// hieuUng: chỉ true khi thay đổi đến từ bấm chuột; gõ phím thì vẽ lại ngay, không chuyển động
function capNhat({ giuThongBao = false, hieuUng = false } = {}) {
  if (!giuThongBao) el.thongBao.hidden = true;
  const cu = S.chon;
  S.ketQua = loc(S.ds, S.boLoc);
  S.soHien = MOI_LAN;
  const vt = S.ketQua.indexOf(S.chon);
  if (vt < 0 || vt >= S.soHien) S.chon = S.ketQua[0] || null; // tin đang chọn phải nằm trong danh sách đang hiện
  const q = ghiURL(S.boLoc);
  history.replaceState(null, "", q ? "?" + q : location.pathname);
  veNhanh();
  const viTriCu = hieuUng ? doViTriCongTy() : null;
  S.dem = demCongTy(S.ds, S.boLoc);
  veCongTy();
  if (viTriCu) flipCongTy(viTriCu);
  if (!S.sua) veNhom(); // đang tạo/sửa nhóm thì không vẽ lại (giữ chữ đang gõ)
  veSoTab();
  veDanhSach();
  if (hieuUng) chay(el.dsTin, MO_VAO, 120);
  // Không vẽ lại khung đọc khi đang viết báo lỗi; cùng tin thì giữ vị trí cuộn (chỉ cập nhật tô sáng)
  if (S.baoChung) return;
  if (S.chon !== cu) veDoc();
  else if (!el.doc.querySelector(".form-bao-loi")) {
    const cuon = el.doc.scrollTop;
    veDoc();
    el.doc.scrollTop = cuon;
  }
}

function xoaLoc(e) {
  S.boLoc = rong();
  el.timCt.value = "";
  dienO();
  capNhat({ hieuUng: e?.detail > 0 });
}

let hen = 0;
function goPhim(o) {
  o.addEventListener("input", () => {
    clearTimeout(hen);
    // đọc cả hai ô: gõ nhanh ô này rồi ô kia không làm mất từ khóa ô trước
    hen = setTimeout(() => { S.boLoc.tieuDe = el.td.value; S.boLoc.noiDung = el.nd.value; capNhat(); }, 200);
  });
}

function ganSuKien() {
  // Phân biệt chuột/bàn phím cho các sự kiện change (checkbox công ty, ô ngày)
  document.addEventListener("pointerdown", () => { S.vuaBamChuot = true; }, true);
  document.addEventListener("keydown", () => { S.vuaBamChuot = false; }, true);
  goPhim(el.td);
  goPhim(el.nd);
  for (const [truong, o] of [["tu", el.tu], ["den", el.den]]) {
    o.addEventListener("change", () => { S.boLoc[truong] = o.value; capNhat({ hieuUng: boiChuot() }); });
  }
  el.nhanh.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-nhanh]");
    if (!b) return;
    [S.boLoc.tu, S.boLoc.den] = khoangNhanh(b.dataset.nhanh);
    dienO();
    capNhat({ hieuUng: e.detail > 0 });
  });
  el.timCt.addEventListener("input", veCongTy);
  el.dsCt.addEventListener("change", (e) => {
    const c = e.target.value;
    const ds = S.boLoc.congTy.filter((x) => x !== c);
    if (e.target.checked) ds.push(c);
    S.boLoc.congTy = ds;
    capNhat({ hieuUng: boiChuot() });
  });
  el.xoa.addEventListener("click", xoaLoc);
  el.tabCt.addEventListener("click", (e) => {
    const b = e.target.closest('[role="tab"]');
    if (!b) return;
    const tab = b === el.tabNhom ? "nhom" : "cong-ty";
    if (tab !== S.tab) chonTab(tab, { hieuUng: e.detail > 0 });
  });
  el.tabCt.addEventListener("keydown", (e) => {
    const di = { ArrowLeft: 1, ArrowRight: 1, Home: "cong-ty", End: "nhom" }[e.key];
    if (!di) return;
    e.preventDefault();
    chonTab(di === 1 ? (S.tab === "nhom" ? "cong-ty" : "nhom") : di, { focus: true });
  });
  el.pnNhom.addEventListener("change", (e) => {
    if (e.target.closest(".nh-chon")) batTatNhom(e.target.value, boiChuot());
  });
  el.pnNhom.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-viec]");
    if (!b) return;
    const chuot = e.detail > 0; // Enter/phím cách: detail = 0
    const id = b.closest(".nh")?.dataset.id;
    const viec = b.dataset.viec;
    if (viec === "tao") moSua(null, chuot);
    else if (viec === "sua") moSua(id, chuot);
    else if (viec === "xoa") hoiXoaNhom(id, chuot);
    else if (viec === "xoa-huy") huyXoaNhom();
    else if (viec === "xoa-ok") xoaNhom(id, chuot);
  });
  el.pnNhom.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && S.hoiXoa && !S.sua) { e.preventDefault(); huyXoaNhom(); }
  });
  // Sửa nhóm ở tab trình duyệt khác: cập nhật theo
  addEventListener("storage", (e) => {
    if (e.key !== KHOA_NHOM) return;
    S.nhom = docNhom(e.newValue);
    if (S.sua?.id && !S.nhom.some((n) => n.id === S.sua.id)) S.sua.id = null; // nhóm đang sửa bị xóa: lưu thành nhóm mới
    if (!S.sua) veNhom();
    veSoTab();
  });
  el.baoLoi.addEventListener("click", (e) => moBaoLoi(null, e.detail === 0)); // Enter/phím cách: detail = 0
  el.dsTin.addEventListener("click", (e) => {
    const b = e.target.closest("button.tin");
    if (!b) return;
    chonTin(Number(b.dataset.i), e.detail > 0); // Enter/phím cách: detail = 0
  });
  el.dsTin.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const i = S.ketQua.indexOf(S.chon) + (e.key === "ArrowDown" ? 1 : -1);
    if (i < 0 || i >= Math.min(S.ketQua.length, S.soHien)) return;
    e.preventDefault();
    chonTin(i, false);
    el.dsTin.querySelector(`button.tin[data-i="${i}"]`)?.focus();
  });
}

function chonTin(i, hieuUng = false) {
  const cu = el.dsTin.querySelector('button.tin[aria-current="true"]');
  if (cu) cu.removeAttribute("aria-current");
  if (S.chon === S.ketQua[i]) hieuUng = false; // bấm lại tin đang mở: không nháy
  S.chon = S.ketQua[i];
  const moi = el.dsTin.querySelector(`button.tin[data-i="${i}"]`);
  if (moi) {
    moi.setAttribute("aria-current", "true");
    moi.scrollIntoView({ block: "nearest" });
  }
  veDoc();
  if (hieuUng) {
    chay(el.doc, giamCD.matches ? MO_VAO
      : [{ opacity: 0, transform: "translateY(4px)" }, { opacity: 1, transform: "none" }], 160);
  }
}

// ---------- khởi động ----------
function veDangTai() {
  el.dsTin.replaceChildren();
  for (let i = 0; i < 7; i++) {
    const x = tao("div", "xuong");
    x.append(tao("i"), tao("i"), tao("i"));
    el.dsTin.append(x);
  }
}

function veLoiTai() {
  el.capNhat.textContent = "Không tải được dữ liệu";
  el.soTin.textContent = " ";
  const t = tao("div", "trong");
  t.append(tao("b", "", "Không tải được dữ liệu"), tao("span", "", "Kiểm tra kết nối mạng rồi tải lại trang."), tao("br"));
  const nut = tao("button", "xoa", "Tải lại trang");
  nut.type = "button";
  nut.addEventListener("click", () => location.reload());
  t.append(nut);
  el.dsTin.replaceChildren(t);
}

async function khoiDong() {
  veDangTai();
  let du;
  try {
    const r = await fetch("data.json", { cache: "no-cache" });
    if (!r.ok) throw new Error("HTTP " + r.status);
    du = await r.json();
  } catch (e) {
    console.error("Lỗi tải data.json:", e);
    veLoiTai();
    return;
  }
  // tên công ty -> mã cổ phiếu để tìm (rỗng nếu chưa lên sàn: tìm bằng tên)
  // S.ck: tên công ty -> mã CK để hiện cạnh tên (rỗng nếu tên đã có mã đó)
  S.ma = {};
  S.ck = {};
  if (du.ma && typeof du.ma === "object") {
    for (const [c, id] of Object.entries(du.ma)) {
      S.ma[c] = maTim(id);
      S.ck[c] = maHien(c, id);
    }
  }
  S.ds = chuanBi(Array.isArray(du.tin) ? du.tin : []);
  for (const t of S.ds) if (!Array.isArray(t.f)) t.f = [];
  S.dsCongTy = [...new Set(S.ds.map((t) => t.c))].sort((a, b) => tenGon(a).localeCompare(tenGon(b), "vi"));
  S.boCongTy = new Set(S.dsCongTy);
  S.nhom = docNhom(docLuu(KHOA_NHOM));
  const cn = du.cap_nhat ? ngayVN(du.cap_nhat.slice(0, 10)) + du.cap_nhat.slice(10) : "";
  el.capNhat.textContent = (cn ? "Cập nhật: " + cn + " · " : "") +
    soVN(S.ds.length) + " tin · " + soVN(S.dsCongTy.length) + " công ty";

  const tuURL = docURL(location.search, S.dsCongTy);
  let giuThongBao = false;
  if (tuURL) {
    S.boLoc = tuURL;
  } else {
    const { ngay, laHomNay } = ngayMacDinh(S.ds, homNayVN());
    if (ngay) {
      S.boLoc.tu = S.boLoc.den = ngay;
      if (!laHomNay) {
        el.thongBao.textContent = "Chưa có tin hôm nay, đang hiện tin ngày " + ngayVN(ngay);
        el.thongBao.hidden = false;
        giuThongBao = true;
      }
    }
  }
  dienO();
  chonTab(docLuu(KHOA_TAB) === "nhom" ? "nhom" : "cong-ty");
  ganSuKien();
  capNhat({ giuThongBao });
  // Lần đầu: khung xương -> tin hiện lần lượt (8 tin đầu, phần còn lại trong màn hình hiện cùng tin thứ 8)
  hienLanLuot([...el.dsTin.querySelectorAll("button.tin")], 20);
  if (S.chon) chay(el.doc, MO_VAO, 200);
  if (!tuURL) history.replaceState(null, "", location.pathname); // link gốc vẫn mở theo mặc định
}

khoiDong();
