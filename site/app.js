// Nối DOM với các hàm lọc trong loc.js. Mọi dữ liệu từ Excel chỉ đưa vào trang bằng textContent.
import {
  tachTu, chuanBi, loc, demCongTy, ngayMacDinh, homNayVN, docURL, ghiURL, toSang, tenTep, ngayVN, boDau,
} from "./loc.js";
import { LOAI_LOI, taoPayload, kiemTra, gui } from "./bao_loi.js";
import { WEB3FORMS_KEY } from "./cau_hinh.js";

const MOI_LAN = 100;
const $ = (id) => document.getElementById(id);
const el = {
  capNhat: $("cap-nhat"), td: $("td"), nd: $("nd"), tu: $("tu"), den: $("den"), nhanh: $("nhanh"),
  timCt: $("tim-ct"), dsCt: $("ds-ct"), xoa: $("xoa-loc"), baoLoiKhac: $("bao-loi-khac"),
  soTin: $("so-tin"), thongBao: $("thong-bao"), dsTin: $("ds-tin"), doc: $("doc"),
};
const S = { ds: [], dsCongTy: [], ketQua: [], chon: null, soHien: MOI_LAN, boLoc: rong(), baoChung: false };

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
function toSangVao(cha, text, cacTu) {
  for (const doan of toSang(text, cacTu)) {
    cha.append(doan.hl ? tao("mark", "", doan.s) : document.createTextNode(doan.s));
  }
  return cha;
}
function laLink(u) {
  return /^https?:\/\//i.test(u || "");
}
// Nhãn gọn: bỏ tiền tố "Chứng khoán " (tên đầy đủ vẫn ở title)
function tenGon(c) {
  return c.replace(/^(Công ty )?(CP |Cổ phần )?Chứng khoán\s+/i, "") || c;
}
function nhanCongTy(c) {
  const e = tao("span", "co", tenGon(c));
  e.title = c;
  return e;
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
function trich(tin, cacTu) {
  const n = tin.n || "";
  let dau = 0;
  for (const w of cacTu) {
    const i = tin._n.indexOf(w);
    if (i !== -1) { dau = Math.max(0, i - 60); break; }
  }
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

function veCongTy() {
  const dem = demCongTy(S.ds, S.boLoc);
  const tim = tachTu(el.timCt.value);
  el.dsCt.replaceChildren();
  let co = 0;
  for (const c of S.dsCongTy) {
    const chon = S.boLoc.congTy.includes(c);
    if (tim.length && !chon && !tim.every((w) => boDau(c).includes(w))) continue;
    const so = dem.get(c) || 0;
    const nhan = tao("label", "ct" + (so ? "" : " rong"));
    const hop = tao("input");
    hop.type = "checkbox";
    hop.checked = chon;
    hop.value = c;
    nhan.append(hop, tao("span", "", tenGon(c)), tao("small", "", soVN(so)));
    nhan.title = c;
    el.dsCt.append(nhan);
    co++;
  }
  if (!co) el.dsCt.append(tao("p", "ct-trong", "Không có công ty phù hợp"));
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
  const tuTd = tachTu(S.boLoc.tieuDe);
  const tuNd = tachTu(S.boLoc.noiDung);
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
    b.append(m, toSangVao(tao("div", "t"), tin.t, tuTd));
    const x = trich(tin, tuNd);
    if (x) b.append(toSangVao(tao("div", "x"), x, tuNd));
    el.dsTin.append(b);
  }
  if (kq.length > S.soHien) {
    const them = tao("button", "them", `Xem thêm ${soVN(Math.min(MOI_LAN, kq.length - S.soHien))} tin`);
    them.type = "button";
    them.addEventListener("click", () => { S.soHien += MOI_LAN; veDanhSach(); });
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
  el.doc.append(dau, toSangVao(tao("h2"), tin.t, tachTu(S.boLoc.tieuDe)));
  el.doc.append(toSangVao(tao("div", "than"), tin.n || "(Không có nội dung)", tachTu(S.boLoc.noiDung)));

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
  bao.addEventListener("click", () => moBaoLoi(tin));
  hd.append(bao);
  el.doc.append(hd, tao("div", "vung-bao-loi"), tao("p", "nguon", "Nguồn: website các công ty chứng khoán, chỉ để tham khảo."));
  el.doc.scrollTop = 0;
}

// ---------- báo lỗi: form mở ngay trong khung đọc (không dùng hộp nổi) ----------
function taoFormBaoLoi(tin, dong) {
  const f = tao("form", "form-bao-loi");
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
  const huy = tao("button", "nut", "Hủy");
  huy.type = "button";
  huy.addEventListener("click", dong);
  const nut = tao("div", "nut-form");
  nut.append(nutGui, huy);
  f.append(nhom, nhanMoTa, nhanEmail, bay, nut, tb);

  if (!WEB3FORMS_KEY) {
    nutGui.disabled = true;
    tb.textContent = "Chức năng báo lỗi chưa được cấu hình.";
  }
  f.addEventListener("submit", async (e) => {
    e.preventDefault();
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
      setTimeout(() => { if (f.isConnected) dong(); }, 2500);
    }
  });
  return f;
}

function moBaoLoi(tin) {
  if (tin) {
    const vung = el.doc.querySelector(".vung-bao-loi");
    if (!vung) return;
    if (vung.firstChild) { vung.firstChild.querySelector("input")?.focus(); return; }
    const f = taoFormBaoLoi(tin, () => vung.replaceChildren());
    vung.append(f);
    f.scrollIntoView({ block: "nearest", behavior: "smooth" });
    f.querySelector("input").focus({ preventScroll: true });
    return;
  }
  el.doc.replaceChildren();
  S.baoChung = true;
  const lai = tao("button", "nut quay-lai", "← Quay lại tin");
  lai.type = "button";
  lai.addEventListener("click", veDoc);
  const f = taoFormBaoLoi(null, veDoc);
  el.doc.append(lai, f);
  el.doc.scrollTop = 0;
  f.querySelector("input").focus();
}

// ---------- lọc lại ----------
function capNhat({ giuThongBao = false } = {}) {
  if (!giuThongBao) el.thongBao.hidden = true;
  const cu = S.chon;
  S.ketQua = loc(S.ds, S.boLoc);
  S.soHien = MOI_LAN;
  const vt = S.ketQua.indexOf(S.chon);
  if (vt < 0 || vt >= S.soHien) S.chon = S.ketQua[0] || null; // tin đang chọn phải nằm trong danh sách đang hiện
  const q = ghiURL(S.boLoc);
  history.replaceState(null, "", q ? "?" + q : location.pathname);
  veNhanh();
  veCongTy();
  veDanhSach();
  // Không vẽ lại khung đọc khi đang viết báo lỗi; cùng tin thì giữ vị trí cuộn (chỉ cập nhật tô sáng)
  if (S.baoChung) return;
  if (S.chon !== cu) veDoc();
  else if (!el.doc.querySelector(".form-bao-loi")) {
    const cuon = el.doc.scrollTop;
    veDoc();
    el.doc.scrollTop = cuon;
  }
}

function xoaLoc() {
  S.boLoc = rong();
  el.timCt.value = "";
  dienO();
  capNhat();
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
  goPhim(el.td);
  goPhim(el.nd);
  for (const [truong, o] of [["tu", el.tu], ["den", el.den]]) {
    o.addEventListener("change", () => { S.boLoc[truong] = o.value; capNhat(); });
  }
  el.nhanh.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-nhanh]");
    if (!b) return;
    [S.boLoc.tu, S.boLoc.den] = khoangNhanh(b.dataset.nhanh);
    dienO();
    capNhat();
  });
  el.timCt.addEventListener("input", veCongTy);
  el.dsCt.addEventListener("change", (e) => {
    const c = e.target.value;
    const ds = S.boLoc.congTy.filter((x) => x !== c);
    if (e.target.checked) ds.push(c);
    S.boLoc.congTy = ds;
    capNhat();
  });
  el.xoa.addEventListener("click", xoaLoc);
  el.baoLoiKhac.addEventListener("click", () => moBaoLoi(null));
  el.dsTin.addEventListener("click", (e) => {
    const b = e.target.closest("button.tin");
    if (!b) return;
    chonTin(Number(b.dataset.i));
  });
  el.dsTin.addEventListener("keydown", (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const i = S.ketQua.indexOf(S.chon) + (e.key === "ArrowDown" ? 1 : -1);
    if (i < 0 || i >= Math.min(S.ketQua.length, S.soHien)) return;
    e.preventDefault();
    chonTin(i);
    el.dsTin.querySelector(`button.tin[data-i="${i}"]`)?.focus();
  });
}

function chonTin(i) {
  const cu = el.dsTin.querySelector('button.tin[aria-current="true"]');
  if (cu) cu.removeAttribute("aria-current");
  S.chon = S.ketQua[i];
  const moi = el.dsTin.querySelector(`button.tin[data-i="${i}"]`);
  if (moi) {
    moi.setAttribute("aria-current", "true");
    moi.scrollIntoView({ block: "nearest" });
  }
  veDoc();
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
  S.ds = chuanBi(Array.isArray(du.tin) ? du.tin : []);
  for (const t of S.ds) if (!Array.isArray(t.f)) t.f = [];
  S.dsCongTy = [...new Set(S.ds.map((t) => t.c))].sort((a, b) => tenGon(a).localeCompare(tenGon(b), "vi"));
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
  ganSuKien();
  capNhat({ giuThongBao });
  if (!tuURL) history.replaceState(null, "", location.pathname); // link gốc vẫn mở theo mặc định
}

khoiDong();
