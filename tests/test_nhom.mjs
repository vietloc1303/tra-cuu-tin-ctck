// Kiểm thử nhóm công ty tự tạo:  node tests/test_nhom.mjs
import assert from "node:assert/strict";
import {
  docNhom, ghiNhom, kiemTraNhom, conLai, trangThai, batNhom, tatNhom, demNhom, DAI_TEN,
} from "../site/nhom.js";

let passed = 0;
function ok(fn, msg) {
  fn();
  passed++;
  console.log("  ok:", msg);
}

const CT = ["SSI", "VND", "HSC", "VPS", "Đông Á"];
const A = { id: "a", ten: "Lớn", congTy: ["SSI", "VND"] };
const B = { id: "b", ten: "Vừa", congTy: ["VND", "HSC"] };

ok(() => {
  assert.deepEqual(docNhom(""), []);
  assert.deepEqual(docNhom("không phải json"), []);
  assert.deepEqual(docNhom('{"id":"a"}'), []);
  assert.deepEqual(docNhom(null), []);
}, "docNhom: rỗng, hỏng, không phải mảng -> []");

ok(() => {
  const nfd = "Đông Á".normalize("NFD");
  const ds = docNhom(JSON.stringify([
    { id: "a", ten: "  Lớn ", congTy: ["SSI", "SSI", 5, "", nfd] },
    { id: "a", ten: "Trùng id", congTy: ["SSI"] },
    { id: "c", ten: "", congTy: ["SSI"] },
    { id: "d", ten: "Không công ty", congTy: [] },
    { ten: "Không id", congTy: ["SSI"] },
    { id: "e", ten: "x".repeat(DAI_TEN + 5), congTy: ["VND"] },
  ]));
  assert.deepEqual(ds, [
    { id: "a", ten: "Lớn", congTy: ["SSI", "Đông Á"] },
    { id: "e", ten: "x".repeat(DAI_TEN), congTy: ["VND"] },
  ]);
}, "docNhom: bỏ nhóm hỏng, trùng id; bỏ công ty trùng; đưa về NFC; cắt tên dài");

ok(() => {
  const ds = [A, { ...B, thua: 1 }];
  assert.deepEqual(docNhom(ghiNhom(ds)), [A, B]);
}, "ghiNhom -> docNhom giữ nguyên, bỏ trường thừa");

ok(() => {
  assert.equal(kiemTraNhom({ ten: "  ", congTy: ["SSI"] }, []).truong, "ten");
  assert.equal(kiemTraNhom({ ten: "x".repeat(DAI_TEN + 1), congTy: ["SSI"] }, []).truong, "ten");
  assert.equal(kiemTraNhom({ ten: "Mới", congTy: [] }, []).truong, "congTy");
  assert.equal(kiemTraNhom({ ten: " lớn ", congTy: ["SSI"] }, [A]).loi, "Đã có nhóm tên này.");
  assert.equal(kiemTraNhom({ ten: "Lớn", congTy: ["SSI"] }, [A], "a").loi, "", "sửa chính nhóm đó: không báo trùng");
  assert.equal(kiemTraNhom({ ten: "Lon", congTy: ["SSI"] }, [A]).loi, "", "khác dấu là tên khác");
  assert.equal(kiemTraNhom({ ten: "Mới", congTy: ["SSI"] }, [A, B]).loi, "");
}, "kiemTraNhom: thiếu tên, tên dài, trùng tên (không phân biệt hoa/thường), thiếu công ty");

ok(() => {
  const n = { id: "x", ten: "X", congTy: ["SSI", "Đã đóng cửa"] };
  assert.deepEqual(conLai(n, CT), ["SSI"]);
  assert.deepEqual(conLai(n, new Set(CT)), ["SSI"]);
  assert.equal(trangThai({ id: "y", ten: "Y", congTy: ["Đã đóng cửa"] }, [], CT), "trong");
  assert.equal(trangThai(n, ["SSI"], CT), "chon", "công ty không còn trong dữ liệu không tính");
}, "conLai, trangThai bỏ qua công ty không còn trong dữ liệu");

ok(() => {
  assert.equal(trangThai(A, [], CT), "khong");
  assert.equal(trangThai(A, ["VND"], CT), "mot-phan");
  assert.equal(trangThai(A, ["VND", "SSI", "VPS"], CT), "chon");
}, "trangThai: khong / mot-phan / chon");

ok(() => {
  const chon = ["VPS", "VND"];
  assert.deepEqual(batNhom(chon, A, CT), ["VPS", "VND", "SSI"]);
  assert.deepEqual(chon, ["VPS", "VND"], "không đổi mảng vào");
}, "batNhom: thêm công ty còn thiếu, giữ thứ tự");

ok(() => {
  // A và B cùng được chọn trọn vẹn: tắt A giữ VND (thuộc B)
  assert.deepEqual(tatNhom(["SSI", "VND", "HSC", "VPS"], A, [A, B], CT), ["VND", "HSC", "VPS"]);
  // B chỉ chọn một phần: tắt A bỏ cả VND
  assert.deepEqual(tatNhom(["SSI", "VND", "VPS"], A, [A, B], CT), ["VPS"]);
}, "tatNhom: giữ công ty thuộc nhóm khác đang chọn trọn vẹn");

ok(() => {
  const dem = new Map([["SSI", 3], ["VND", 2]]);
  assert.equal(demNhom(A, dem), 5);
  assert.equal(demNhom(B, dem), 2);
}, "demNhom");

console.log(`Tất cả ${passed} kiểm tra OK`);
