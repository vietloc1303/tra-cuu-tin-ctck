// Hàm thuần cho nhóm công ty tự tạo (lưu trong localStorage của trình duyệt, test được bằng Node).
// Nhóm chỉ là lối tắt: chọn nhóm = thêm các công ty của nhóm vào bộ lọc công ty (boLoc.congTy),
// nên URL, tab "Công ty" và bộ đếm tin vẫn dùng chung một trạng thái.

export const KHOA_NHOM = "ctck-nhom";
export const DAI_TEN = 40;

const _nfc = (s) => s.normalize("NFC");

// Chuỗi JSON đã lưu -> mảng nhóm hợp lệ {id, ten, congTy[]}. Hỏng hoặc lạ -> bỏ qua.
export function docNhom(chuoi) {
  let du;
  try {
    du = JSON.parse(chuoi || "[]");
  } catch {
    return [];
  }
  if (!Array.isArray(du)) return [];
  const kq = [];
  const daCo = new Set();
  for (const n of du) {
    if (!n || typeof n !== "object") continue;
    const id = typeof n.id === "string" ? n.id : "";
    const ten = typeof n.ten === "string" ? _nfc(n.ten).trim().slice(0, DAI_TEN) : "";
    const congTy = Array.isArray(n.congTy)
      ? [...new Set(n.congTy.filter((c) => typeof c === "string" && c).map(_nfc))]
      : [];
    if (!id || daCo.has(id) || !ten || !congTy.length) continue;
    daCo.add(id);
    kq.push({ id, ten, congTy });
  }
  return kq;
}

export function ghiNhom(ds) {
  return JSON.stringify(ds.map(({ id, ten, congTy }) => ({ id, ten, congTy })));
}

const _khoaTen = (t) => _nfc(t).trim().replace(/\s+/g, " ").toLocaleLowerCase("vi");

// Lỗi khi lưu nhóm (chuỗi để hiện cho người dùng), hợp lệ -> "". truong: ô cần đưa con trỏ tới.
export function kiemTraNhom({ ten, congTy }, ds, idDangSua = null) {
  const t = (ten || "").trim();
  if (!t) return { loi: "Đặt tên cho nhóm.", truong: "ten" };
  if (t.length > DAI_TEN) return { loi: `Tên nhóm tối đa ${DAI_TEN} ký tự.`, truong: "ten" };
  if (ds.some((n) => n.id !== idDangSua && _khoaTen(n.ten) === _khoaTen(t))) {
    return { loi: "Đã có nhóm tên này.", truong: "ten" };
  }
  if (!congTy.length) return { loi: "Chọn ít nhất 1 công ty.", truong: "congTy" };
  return { loi: "", truong: "" };
}

// Công ty của nhóm còn có trong dữ liệu hiện tại (công ty đã đổi tên / không còn tin thì bỏ qua)
export function conLai(nhom, dsCongTy) {
  const co = dsCongTy instanceof Set ? dsCongTy : new Set(dsCongTy);
  return nhom.congTy.filter((c) => co.has(c));
}

// "chon": mọi công ty của nhóm đang được chọn; "mot-phan": một số; "khong": chưa; "trong": nhóm không còn công ty nào
export function trangThai(nhom, congTyChon, dsCongTy) {
  const ds = conLai(nhom, dsCongTy);
  if (!ds.length) return "trong";
  const chon = new Set(congTyChon);
  const so = ds.filter((c) => chon.has(c)).length;
  return so === ds.length ? "chon" : so ? "mot-phan" : "khong";
}

// Bật nhóm: thêm các công ty còn thiếu, giữ thứ tự cũ. Không đổi mảng vào.
export function batNhom(congTyChon, nhom, dsCongTy) {
  const chon = new Set(congTyChon);
  return [...congTyChon, ...conLai(nhom, dsCongTy).filter((c) => !chon.has(c))];
}

// Tắt nhóm: bỏ các công ty của nhóm, trừ công ty thuộc nhóm khác đang được chọn trọn vẹn.
export function tatNhom(congTyChon, nhom, dsNhom, dsCongTy) {
  const giu = new Set();
  for (const n of dsNhom) {
    if (n.id !== nhom.id && trangThai(n, congTyChon, dsCongTy) === "chon") for (const c of n.congTy) giu.add(c);
  }
  const bo = new Set(nhom.congTy);
  return congTyChon.filter((c) => !bo.has(c) || giu.has(c));
}

// Số tin của nhóm = tổng số tin các công ty (dem: Map công ty -> số tin)
export function demNhom(nhom, dem) {
  let s = 0;
  for (const c of nhom.congTy) s += dem.get(c) || 0;
  return s;
}
