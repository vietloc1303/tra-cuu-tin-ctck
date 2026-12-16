// Báo lỗi: dựng nội dung gửi Web3Forms (mail về hộp thư chủ trang; trang chỉ chứa access key).
import { ngayVN } from "./loc.js";

export const LOAI_LOI = ["Ngày", "Công ty", "Tiêu đề", "Nội dung", "File đính kèm", "Link bài gốc", "Khác"];
const API = "https://api.web3forms.com/submit";

function catNgan(s, n) {
  return s.length > n ? s.slice(0, n) + "…" : s;
}

export function taoPayload({ key, tin, loai, moTa, email, botcheck }) {
  const p = {
    access_key: key,
    subject: tin
      ? `[Báo lỗi] ${loai} – ${tin.c} – ${catNgan(tin.t, 60)}`
      : `[Báo lỗi] ${loai} – Lỗi chung`,
    from_name: "Web tra cứu tin CTCK",
    loai_loi: loai,
    mo_ta: moTa.trim(),
  };
  if (botcheck) p.botcheck = true; // ô bẫy bị tích = máy spam; người thật thì bỏ trường này
  if (tin) {
    p.cong_ty = tin.c;
    p.ngay = ngayVN(tin.d);
    p.tieu_de = tin.t;
    p.link_bai = tin.l || "(không có)";
  }
  if (email && email.trim()) p.email = email.trim();
  return p;
}

export function kiemTra({ loai, moTa, email }) {
  if (!LOAI_LOI.includes(loai)) return "Vui lòng chọn lỗi nằm ở đâu.";
  if (!moTa || !moTa.trim()) return "Vui lòng mô tả lỗi.";
  if (email && email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return "Email chưa đúng dạng, ví dụ: ten@congty.vn (hoặc để trống).";
  }
  return null;
}

export async function gui(payload, fetchFn = fetch) {
  try {
    const r = await fetchFn(API, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
    });
    const kq = await r.json();
    if (kq && kq.success) return { ok: true, thongBao: "Đã gửi báo lỗi, cảm ơn bạn!" };
  } catch (e) {
    console.error("Lỗi gửi báo lỗi:", e);
  }
  return { ok: false, thongBao: "Gửi thất bại, vui lòng thử lại sau" };
}
