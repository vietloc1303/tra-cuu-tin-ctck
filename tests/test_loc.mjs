// Kiểm thử hàm lọc/tìm:  node tests/test_loc.mjs
import assert from "node:assert/strict";
import {
  boDau, tachCum, coDuCum, viTriDau, chuanBi, khop, loc, demCongTy, ngayMacDinh, homNayVN,
  docURL, ghiURL, toSang, tenTep, ngayVN, tenGon, tenHien, khopCongTy, sapCongTy, maTim, maHien, MA_CK,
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
ok(() => {
  const nfd = "Thị trường chứng khoán".normalize("NFD");
  const ds = chuanBi([{ d: "2026-12-15", c: "X", t: nfd, n: nfd, f: [], l: "" }]);
  assert.equal(loc(ds, bl({ tieuDe: "truong" })).length, 1);
  assert.equal(loc(ds, bl({ noiDung: "trường".normalize("NFD") })).length, 1);
  assert.equal(loc(ds, bl({ tieuDe: "trường" })).length, 1);
  assert.equal(ds[0].t, "Thị trường chứng khoán", "chuanBi đưa về NFC");
  assert.deepEqual(toSang(ds[0].t, tachCum("truong")).filter((x) => x.hl).map((x) => x.s), ["trường"]);
}, "chữ lưu dạng tách dấu (NFD) vẫn tìm và tô sáng đúng");

ok(() => assert.equal(loc(DS, bl({ tieuDe: "  TRAI  phieu " })).length, 3), "tìm tiêu đề không dấu, hoa/thường, thừa khoảng trắng");
ok(() => assert.equal(loc(DS, bl({ tieuDe: "trai phieu" })).length, 3), "nhiều tiếng: cụm liền");
ok(() => assert.equal(loc(DS, bl({ tieuDe: "phieu trai" })).length, 0), "cụm đảo thứ tự -> không khớp");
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

ok(() => assert.deepEqual(toSang("Chào bán Trái phiếu", tachCum("trai phieu")),
  [{ s: "Chào bán ", hl: false }, { s: "Trái phiếu", hl: true }]), "toSang tô đúng chữ có dấu");
ok(() => {
  const text = "Trái phiếu, trái phiếu và TRÁI PHIẾU";
  const kq = toSang(text, tachCum("trai phieu"));
  assert.equal(kq.map((x) => x.s).join(""), text);
  assert.equal(kq.filter((x) => x.hl).length, 3);
}, "toSang nhiều chỗ, nối lại bằng văn bản gốc");
ok(() => assert.deepEqual(toSang("abc", []), [{ s: "abc", hl: false }]), "toSang không từ khóa");

const T = (s, q) => coDuCum(s.normalize("NFC"), tachCum(q));
ok(() => {
  assert.equal(T("Đăng ký giao dịch", "ký"), true);
  assert.equal(T("Kỳ hạn 12 tháng", "ký"), false);
  assert.equal(T("Kỳ hạn", "ky"), true);
  assert.equal(T("KÝ HỢP ĐỒNG", "ký hợp đồng"), true);
  assert.equal(T("Ký", "ký".normalize("NFD")), true);
}, "tìm đúng dấu; không dấu thì khớp mọi dấu; HOA/NFD");
ok(() => {
  assert.equal(T("Thông báo giải chấp cổ phiếu", "giải chấp"), true);
  assert.equal(T("giải thể, chấp thuận", "giải chấp"), false);
  assert.equal(T("giải\nchấp", "giai chap"), true);
  assert.equal(T("giải. Chấp", "giải chấp"), false);
  assert.equal(T("ngân hàng ban", "an"), false);
}, "cụm liền, nguyên tiếng, xuống dòng ok, dấu câu chặn");
ok(() => {
  assert.equal(T("Đợt 1", "dot 1"), true);
  assert.equal(T("Đợt 1", "đợt"), true);
  assert.equal(T("dot", "đợt"), false);
}, "đ/d");
ok(() => {
  assert.equal(T("giải chấp cổ phiếu", "giải chấp, cổ phiếu"), true);
  assert.equal(T("giải chấp", "giải chấp, trái phiếu"), false);
  assert.deepEqual(tachCum(" , ,  "), []);
}, "nhiều cụm cách bằng dấu phẩy: VÀ; ô chỉ dấu phẩy = rỗng");
ok(() => {
  assert.equal(T("Lãi (năm)", "(năm)"), true);
  assert.equal(T("C++ a.b", "a.b"), true);
  assert.equal(T("axb", "a.b"), false);
  assert.doesNotThrow(() => tachCum("(+?*[ ."));
}, "ký tự đặc biệt của regex không lỗi");
ok(() => {
  assert.deepEqual(toSang("Đăng ký, kỳ họp", tachCum("ký")),
    [{ s: "Đăng ", hl: false }, { s: "ký", hl: true }, { s: ", kỳ họp", hl: false }]);
  assert.deepEqual(toSang("Ký và kỳ", tachCum("ky")).filter((x) => x.hl).map((x) => x.s), ["Ký", "kỳ"]);
}, "toSang theo regex");
ok(() => {
  assert.equal(viTriDau("abc giải chấp", tachCum("giai chap")), 4);
  assert.equal(viTriDau("abc", tachCum("x")), -1);
}, "viTriDau");

ok(() => {
  assert.equal(T("Uỷ ban chứng khoán", "ủy ban"), true);
  assert.equal(T("ủy ban chứng khoán", "ủy ban"), true);
  assert.equal(T("ủy quyền", "uỷ quyền"), true);
  assert.equal(T("hoà giải", "hòa"), true);
  assert.equal(T("hóa đơn", "hoá"), true);
  assert.equal(T("khoẻ mạnh", "khỏe"), true);
  assert.equal(T("thuỷ sản", "thủy"), true);
  assert.equal(T("thủy sản", "thuỷ"), true);
  assert.equal(T("đá quý", "quý"), true);
  assert.equal(T("hoan nghênh", "hoàn"), false);
  assert.equal(T("hòan", "hoàn"), false);
  assert.equal(T("hoàn thành", "hoàn"), true);
  assert.equal(T("khuyến mãi", "khuyến"), true);
  assert.deepEqual(toSang("Thông báo Uỷ ban", tachCum("ủy ban")).filter((x) => x.hl).map((x) => x.s), ["Uỷ ban"]);
}, "dấu kiểu cũ/mới: òa↔oà, òe↔oè, ủy↔uỷ (không áp dụng khi có phụ âm cuối hoặc 'qu')");
ok(() => {
  assert.equal(T("ngân hàng anh", "an"), false);
  assert.equal(T("ĐỢT 1", "dot"), true);
  const ds = chuanBi([
    { d: "", c: "X", t: "Thông báo giải chấp cổ phiếu", n: "", f: [], l: "1" },
    { d: "", c: "X", t: "Thông báo giải chấp", n: "", f: [], l: "2" },
    { d: "", c: "X", t: "cổ phiếu giải thể", n: "", f: [], l: "3" },
  ]);
  assert.deepEqual(loc(ds, bl({ tieuDe: "giải chấp, cổ phiếu" })).map((t) => t.l), ["1"]);
  assert.deepEqual(loc(ds, bl({ tieuDe: "co phieu,thong bao" })).map((t) => t.l), ["1"]);
}, "biên phía sau; ĐỢT/dot; loc() nhiều cụm có dấu phẩy");
ok(() => {
  assert.equal(tachCum("1,5 tỷ").length, 1);
  assert.equal(T("Giá trị 1,5 tỷ đồng", "1,5 tỷ"), true);
  assert.equal(T("1 5 tỷ", "1,5 tỷ"), false);
  assert.equal(tachCum("giải chấp, cổ phiếu").length, 2);
  assert.equal(tachCum("1,2,3").length, 1);
  assert.equal(tachCum("năm 2026,1").length, 1);
  assert.equal(tachCum("a, 1").length, 2);
}, "tachCum: dấu phẩy giữa hai chữ số không tách cụm");
ok(() => {
  for (const m of tachCum("giải chấp, ky")) assert.ok(!m.source.includes("(?<"), "không dùng lookbehind");
  assert.deepEqual(toSang("ky ky", tachCum("ky")).filter((x) => x.hl).map((x) => x.s), ["ky", "ky"]);
  assert.equal(viTriDau("x ký", tachCum("ky")), 2);
  assert.equal(viTriDau("ký", tachCum("ky")), 0);
}, "mẫu không lookbehind (Safari cũ), vị trí khớp đúng");

ok(() => assert.equal(tenTep("https://x/upload/Thong%20bao_signed.pdf"), "Thong bao_signed.pdf"), "tenTep giải mã tên tệp");
ok(() => assert.equal(tenTep("https://x/%E0%A4%A"), "%E0%A4%A"), "tenTep mã lỗi -> giữ nguyên");
ok(() => assert.equal(tenTep("https://x/"), "Tệp đính kèm"), "tenTep rỗng -> 'Tệp đính kèm'");
ok(() => assert.equal(ngayVN("2026-12-15"), "15/12/2026"), "ngayVN");
ok(() => assert.equal(ngayVN(""), "Không rõ ngày"), "ngayVN rỗng");

ok(() => {
  assert.equal(khopCongTy("Chứng khoán Nhất Việt", "vfs", tachCum("vfs")), true);
  assert.equal(khopCongTy("Chứng khoán Nhất Việt", "vfs", tachCum("nhat viet")), true);
  assert.equal(khopCongTy("Chứng khoán Nhất Việt", "vfs", tachCum("Nhất Việt")), true);
  assert.equal(khopCongTy("Chứng khoán Nhất Việt", "vfs", tachCum("vf")), false);
  assert.equal(khopCongTy("Chứng khoán Nhất Việt", "", tachCum("viet")), true);
  assert.equal(khopCongTy("Chứng khoán Vietcap (VCI)", "vietcap", tachCum("vci")), true);
  assert.equal(khopCongTy("X", "", []), true);
  assert.equal(tenGon("Công ty CP Chứng khoán Nhất Việt"), "Nhất Việt");
  // VSC trùng mã cổ phiếu Viconship (HOSE): bỏ "(VSC)", hiện đủ "Chứng khoán Việt" (không gọn còn "Việt")
  assert.equal(tenGon("Chứng khoán Việt (VSC)"), "Chứng khoán Việt");
  assert.equal(tenGon("Chứng khoán Việt (VSC)".normalize("NFD")), "Chứng khoán Việt");
  assert.equal(tenHien("Chứng khoán Việt (VSC)"), "Chứng khoán Việt");
  assert.equal(tenHien("Chứng khoán Việt Thành (VTS)"), "Chứng khoán Việt Thành (VTS)");
  assert.equal(tenGon("Chứng khoán Việt Thành (VTS)"), "Việt Thành (VTS)");
  assert.equal(tenHien("constructor"), "constructor");
}, "khopCongTy, tenGon, tenHien");
ok(() => {
  // chỉ mã cổ phiếu; id trang nguồn không dùng để tìm
  assert.equal(maTim("vdsc"), "VDS");
  assert.equal(maTim("ssi"), "SSI");
  assert.equal(maTim("pinetree"), ""); // chưa lên sàn: tìm bằng tên
  assert.equal(maTim(""), "");
  assert.equal(maTim(undefined), "");
  assert.equal(maTim("constructor"), ""); // không lấy nhầm thuộc tính của Object
  for (const [id, ck] of Object.entries(MA_CK)) {
    assert.match(id, /^[a-z0-9]+$/, id);
    assert.match(ck, /^[A-Z0-9]{3}$/, ck);
  }
  // tìm theo mã cổ phiếu, chữ hoa hay thường đều được
  assert.equal(khopCongTy("Chứng khoán Rồng Việt (VDSC)", maTim("vdsc"), tachCum("VDS")), true);
  assert.equal(khopCongTy("Chứng khoán FPT (FPTS)", maTim("fpts"), tachCum("fts")), true);
  assert.equal(khopCongTy("Chứng khoán TCBS", maTim("tcbs"), tachCum("tcx")), true);
  assert.equal(khopCongTy("Chứng khoán VietinBank (VBSE)", maTim("vbse"), tachCum("CTS")), true);
  assert.equal(khopCongTy("Chứng khoán VPS", maTim("vps"), tachCum("vck")), true);
  assert.equal(khopCongTy("Chứng khoán Tiên Phong (TPS)", maTim("tps"), tachCum("ors")), true);
  assert.equal(khopCongTy("Chứng khoán Rồng Việt (VDSC)", maTim("vdsc"), tachCum("vd")), false);
  assert.equal(khopCongTy("Chứng khoán Pinetree", maTim("pinetree"), tachCum("vds")), false);
  // chưa niêm yết: chỉ tìm bằng tên đang hiện
  assert.equal(khopCongTy("Chứng khoán Pinetree", maTim("pinetree"), tachCum("pinetree")), true);
  assert.equal(khopCongTy("Chứng khoán Vikki", maTim("vikkibanks"), tachCum("vikkibanks")), false);
  assert.equal(khopCongTy("Chứng khoán Capital (CAS)", maTim("casc"), tachCum("casc")), false);
  // "VSC" là mã cổ phiếu Viconship, không ra Chứng khoán Việt (tên gốc có "(VSC)", id "vsc")
  assert.equal(khopCongTy("Chứng khoán Việt (VSC)", maTim("vsc"), tachCum("vsc")), false);
  assert.equal(khopCongTy("Chứng khoán Việt (VSC)".normalize("NFD"), maTim("vsc"), tachCum("VSC")), false);
  assert.equal(khopCongTy("Chứng khoán Việt (VSC)", maTim("vsc"), tachCum("chung khoan viet")), true);
}, "maTim: tìm công ty theo mã cổ phiếu");
ok(() => {
  assert.equal(maHien("Chứng khoán Rồng Việt (VDSC)", "vdsc"), "VDS"); // VDSC không phải VDS
  assert.equal(maHien("Chứng khoán Kafi (KAFI)", "kafi"), "KAI");
  assert.equal(maHien("Chứng khoán TCBS", "tcbs"), "TCX");
  assert.equal(maHien("Chứng khoán MB (MBS)", "mbs"), ""); // tên đã có mã
  assert.equal(maHien("Chứng khoán SSI", "ssi"), "");
  assert.equal(maHien("Chứng khoán Vietcap (VCI)", "vietcap"), "");
  assert.equal(maHien("Chứng khoán Pinetree", "pinetree"), ""); // chưa lên sàn
  assert.equal(maHien("Chứng khoán X", undefined), "");
}, "maHien: mã CK hiện cạnh tên, không lặp");
ok(() => {
  const dem = new Map([["Chứng khoán B", 2], ["Chứng khoán C", 5], ["Chứng khoán A", 2]]);
  const ds = ["Chứng khoán A", "Chứng khoán B", "Chứng khoán C", "Chứng khoán D", "Chứng khoán Đ"];
  const goc = [...ds];
  assert.deepEqual(sapCongTy(ds, dem, ["Chứng khoán D"]),
    ["Chứng khoán D", "Chứng khoán C", "Chứng khoán A", "Chứng khoán B", "Chứng khoán Đ"]);
  assert.deepEqual(ds, goc);
}, "sapCongTy");

console.log(`Tất cả ${passed} kiểm tra OK`);
