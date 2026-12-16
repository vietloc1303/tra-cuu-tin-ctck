// Kiểm thử báo lỗi:  node tests/test_bao_loi.mjs
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { LOAI_LOI, taoPayload, kiemTra, gui } from "../site/bao_loi.js";

let passed = 0;
async function ok(fn, msg) {
  await fn();
  passed++;
  console.log("  ok:", msg);
}

const TIN = { d: "2026-12-15", c: "LPBS", t: "Thông báo chào bán trái phiếu ra công chúng năm 2026 đợt 1 của Công ty Cổ phần Chứng khoán", n: "x", f: [], l: "https://x/a" };

await ok(() => assert.deepEqual(LOAI_LOI, ["Ngày", "Công ty", "Tiêu đề", "Nội dung", "File đính kèm", "Link bài gốc", "Khác"]), "7 loại lỗi");

await ok(() => {
  const p = taoPayload({ key: "K", tin: TIN, loai: "Nội dung", moTa: "  sai nội dung  ", email: "", botcheck: false });
  assert.ok(p.subject.startsWith("[Báo lỗi] Nội dung – LPBS – "));
  assert.ok(p.subject.endsWith("…"));
  assert.equal(p.subject.length, "[Báo lỗi] Nội dung – LPBS – ".length + 61);
  assert.equal(p.access_key, "K");
  assert.equal(p.from_name, "Web tra cứu tin CTCK");
  assert.equal(p.loai_loi, "Nội dung");
  assert.equal(p.mo_ta, "sai nội dung");
  assert.equal(p.cong_ty, "LPBS");
  assert.equal(p.ngay, "15/12/2026");
  assert.equal(p.tieu_de, TIN.t);
  assert.equal(p.link_bai, "https://x/a");
  assert.ok(!("botcheck" in p), "ô bẫy không tích thì không gửi botcheck");
  assert.ok(!("email" in p));
}, "payload báo lỗi 1 tin: tiêu đề mail, thông tin tin, không có email khi bỏ trống");

await ok(() => {
  const p = taoPayload({ key: "K", tin: null, loai: "Khác", moTa: "trang chậm", email: "a@b.vn", botcheck: false });
  assert.equal(p.subject, "[Báo lỗi] Khác – Lỗi chung");
  assert.ok(!("cong_ty" in p) && !("link_bai" in p));
  assert.equal(p.email, "a@b.vn");
  assert.equal(taoPayload({ key: "K", tin: null, loai: "Khác", moTa: "x", email: "", botcheck: true }).botcheck, true);
}, "payload lỗi chung + email người báo");

await ok(() => {
  assert.notEqual(kiemTra({ loai: "", moTa: "x", email: "" }), null);
  assert.notEqual(kiemTra({ loai: "Ngày", moTa: "   ", email: "" }), null);
  assert.notEqual(kiemTra({ loai: "Ngày", moTa: "x", email: "abc" }), null);
  assert.equal(kiemTra({ loai: "Ngày", moTa: "x", email: "" }), null);
  assert.equal(kiemTra({ loai: "Ngày", moTa: "x", email: "a@b.vn" }), null);
}, "kiemTra: bắt chọn loại, mô tả không rỗng, email đúng dạng nếu có");

await ok(async () => {
  let daGui;
  const fetchGia = async (url, opt) => { daGui = { url, opt }; return { json: async () => ({ success: true }) }; };
  const kq = await gui({ access_key: "K", mo_ta: "x" }, fetchGia);
  assert.equal(kq.ok, true);
  assert.equal(kq.thongBao, "Đã gửi báo lỗi, cảm ơn bạn!");
  assert.equal(daGui.url, "https://api.web3forms.com/submit");
  assert.equal(daGui.opt.method, "POST");
  assert.equal(daGui.opt.headers["Content-Type"], "application/json");
  assert.equal(JSON.parse(daGui.opt.body).access_key, "K");
}, "gui thành công");

await ok(async () => {
  const kq = await gui({}, async () => { throw new Error("mạng"); });
  assert.deepEqual(kq, { ok: false, thongBao: "Gửi thất bại, vui lòng thử lại sau" });
  const kq2 = await gui({}, async () => ({ json: async () => ({ success: false }) }));
  assert.equal(kq2.ok, false);
}, "gui thất bại: lỗi mạng hoặc dịch vụ từ chối");

await ok(() => {
  const thuMuc = new URL("../site/", import.meta.url);
  for (const f of readdirSync(thuMuc)) {
    if (f === "data.json") continue;
    const s = readFileSync(new URL(f, thuMuc), "utf8");
    assert.ok(!/@gmail\.com/i.test(s), "lộ email trong " + f);
  }
}, "không có địa chỉ email người dùng trong site/");

console.log(`Tất cả ${passed} kiểm tra OK`);
