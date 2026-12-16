// Kiểm thử hàm lọc/tìm:  node tests/test_loc.mjs
import assert from "node:assert/strict";
import {
  boDau, tachTu, chuanBi, khop, loc, demCongTy, ngayMacDinh, homNayVN,
  docURL, ghiURL, toSang, tenTep, ngayVN,
} from "../site/loc.js";

let passed = 0;
function ok(fn, msg) {
  fn();
  passed++;
  console.log("  ok:", msg);
}

const DS = chuanBi([
  { d: "2026-12-15", c: "LPBS", t: "Thông báo chào bán trái phiếu ra công chúng", n: "LPBank chào bán trái phiếu năm 2026", f: ["https://x/1.pdf"], l: "https://x/a" },
  { d: "2026-12-12", c: "SBSI", t: "Thông báo chào bán trái phiếu MSB", n: "Chi tiết đợt 1", f: [], l: "https://x/b" },
  { d: "2026-11-20", c: "LPBS", t: "Kết quả chào bán trái phiếu", n: "Báo cáo kết quả chào bán", f: [], l: "https://x/c" },
  { d: "", c: "Đông Á", t: "Thông báo đổi tên", n: "Nội dung", f: [], l: "" },
]);
const RONG = { tieuDe: "", noiDung: "", tu: "", den: "", congTy: [] };
const bl = (x) => ({ ...RONG, ...x });

ok(() => assert.equal(boDau("Trái Phiếu ĐỢT 1"), "trai phieu dot 1"), "boDau: bỏ dấu, chữ thường, đ -> d");
ok(() => { const x = "Chứng khoán Đông Á"; assert.equal(boDau(x).length, x.length); }, "boDau giữ nguyên độ dài");
ok(() => assert.deepEqual(tachTu("  TRAI  phieu "), ["trai", "phieu"]), "tachTu bỏ khoảng trắng thừa");
ok(() => {
  const nfd = "Thị trường chứng khoán".normalize("NFD");
  const ds = chuanBi([{ d: "2026-12-15", c: "X", t: nfd, n: nfd, f: [], l: "" }]);
  assert.equal(loc(ds, bl({ tieuDe: "truong" })).length, 1);
  assert.equal(loc(ds, bl({ noiDung: "trường".normalize("NFD") })).length, 1);
  assert.equal(loc(ds, bl({ tieuDe: "trường" })).length, 1);
  assert.equal(ds[0].t, "Thị trường chứng khoán", "chuanBi đưa về NFC");
  assert.deepEqual(toSang(ds[0].t, ["truong"]).filter((x) => x.hl).map((x) => x.s), ["trường"]);
}, "chữ lưu dạng tách dấu (NFD) vẫn tìm và tô sáng đúng");

ok(() => assert.equal(loc(DS, bl({ tieuDe: "  TRAI  phieu " })).length, 3), "tìm tiêu đề không dấu, hoa/thường, thừa khoảng trắng");
ok(() => assert.equal(loc(DS, bl({ tieuDe: "phieu trai" })).length, 3), "nhiều từ: đủ các từ, không cần liền nhau");
ok(() => assert.equal(loc(DS, bl({ tieuDe: "dong a" })).length, 0), "tiêu đề không chứa tên công ty");
ok(() => assert.equal(loc(DS, bl({ tieuDe: "doi ten" }))[0].c, "Đông Á"), "khớp chữ có đ");

ok(() => {
  const kq = loc(DS, bl({ tieuDe: "trái phiếu", noiDung: "chào bán", tu: "2026-12-01", den: "2026-12-15", congTy: ["LPBS"] }));
  assert.deepEqual(kq.map((t) => t.l), ["https://x/a"]);
}, "kết hợp 4 bộ lọc: VÀ");
ok(() => assert.equal(loc(DS, bl({ congTy: ["LPBS", "SBSI"] })).length, 3), "nhiều công ty: HOẶC");
ok(() => assert.equal(loc(DS, RONG).length, 4), "không lọc: có cả tin không ngày");
ok(() => assert.ok(loc(DS, bl({ tu: "2026-01-01" })).every((t) => t.d)), "lọc ngày: loại tin không ngày");
ok(() => assert.equal(loc(DS, bl({ tu: "2026-12-15", den: "2026-12-15" })).length, 1), "lọc ngày gồm 2 đầu mút");
ok(() => assert.equal(loc(DS, bl({ tu: "2026-12-15", den: "2026-12-01" })).length, 0), "từ > đến -> 0 tin");
ok(() => assert.equal(khop(DS[1], bl({ congTy: ["LPBS"] }), true), true), "khop bỏ qua lọc công ty khi được yêu cầu");

ok(() => {
  const m = demCongTy(DS, bl({ tieuDe: "trai phieu", congTy: ["LPBS"] }));
  assert.equal(m.get("LPBS"), 2);
  assert.equal(m.get("SBSI"), 1);
  assert.equal(m.get("Đông Á") || 0, 0);
}, "demCongTy đếm theo mọi bộ lọc trừ công ty");

ok(() => assert.deepEqual(ngayMacDinh(DS, "2026-12-16"), { ngay: "2026-12-15", laHomNay: false }), "chưa có tin hôm nay -> ngày gần nhất có tin");
ok(() => assert.deepEqual(ngayMacDinh(DS, "2026-12-15"), { ngay: "2026-12-15", laHomNay: true }), "có tin hôm nay");
ok(() => assert.deepEqual(ngayMacDinh(DS, "2026-12-13"), { ngay: "2026-12-12", laHomNay: false }), "không lấy ngày tương lai");
ok(() => assert.deepEqual(ngayMacDinh([], "2026-12-15"), { ngay: "", laHomNay: false }), "không có tin -> rỗng");
ok(() => assert.equal(homNayVN(new Date("2026-12-15T18:30:00Z")), "2026-12-16"), "homNayVN theo giờ Việt Nam");

ok(() => {
  assert.deepEqual(docURL("?td=trai&tu=2026-13-45&ct=LPBS&ct=XYZ&abc=1", ["LPBS", "SBSI"]),
    { tieuDe: "trai", noiDung: "", tu: "", den: "", congTy: ["LPBS"] });
}, "docURL bỏ ngày sai, công ty lạ, tham số lạ");
ok(() => assert.equal(docURL("", ["LPBS"]), null), "docURL không tham số -> null");
ok(() => assert.equal(docURL("?abc=1", ["LPBS"]), null), "docURL chỉ có tham số lạ -> null");
ok(() => {
  const b = { tieuDe: "trái phiếu", noiDung: "chào bán", tu: "2026-12-01", den: "2026-12-15", congTy: ["LPBS", "Đông Á"] };
  assert.deepEqual(docURL("?" + ghiURL(b), ["LPBS", "Đông Á"]), b);
}, "ghiURL -> docURL trả lại đúng bộ lọc");
ok(() => assert.equal(ghiURL(RONG), ""), "ghiURL bộ lọc rỗng -> chuỗi rỗng");
ok(() => assert.equal(docURL("?" + ghiURL(bl({ tu: "2026-12-01" })), []).tu, "2026-12-01"), "docURL giữ bộ lọc chỉ có ngày");

ok(() => assert.deepEqual(toSang("Chào bán Trái phiếu", ["trai phieu"]),
  [{ s: "Chào bán ", hl: false }, { s: "Trái phiếu", hl: true }]), "toSang tô đúng chữ có dấu");
ok(() => {
  const text = "Trái phiếu, trái phiếu và TRÁI PHIẾU";
  const kq = toSang(text, ["trai", "phieu"]);
  assert.equal(kq.map((x) => x.s).join(""), text);
  assert.equal(kq.filter((x) => x.hl).length, 6);
}, "toSang nhiều từ, nối lại bằng văn bản gốc");
ok(() => assert.deepEqual(toSang("abc", []), [{ s: "abc", hl: false }]), "toSang không từ khóa");

ok(() => assert.equal(tenTep("https://x/upload/Thong%20bao_signed.pdf"), "Thong bao_signed.pdf"), "tenTep giải mã tên tệp");
ok(() => assert.equal(tenTep("https://x/%E0%A4%A"), "%E0%A4%A"), "tenTep mã lỗi -> giữ nguyên");
ok(() => assert.equal(tenTep("https://x/"), "Tệp đính kèm"), "tenTep rỗng -> 'Tệp đính kèm'");
ok(() => assert.equal(ngayVN("2026-12-15"), "15/12/2026"), "ngayVN");
ok(() => assert.equal(ngayVN(""), "Không rõ ngày"), "ngayVN rỗng");

console.log(`Tất cả ${passed} kiểm tra OK`);
