// Dán link Google Apps Script (kết thúc bằng /exec) vào giữa hai dấu nháy để bật nút nộp điểm.
window.LINK_THU_DIEM = "https://script.google.com/macros/s/AKfycbzgHJqTSVBsLORnbe3zMcOcymfLkXaHZLL7bQZg-RbCF-435bWbu__6qKKigNtMuPp9/exec";

/* ============ LỊCH NỘP BÀI: đổi hạn thì chỉ sửa ở đây (giờ Việt Nam). Đề không có tên ở đây thì luôn mở. ============ */
window.HAN_NOP = {
  "tn204-v1": "2026-12-30T22:00", // Tây Ninh
  "ht2026-v1": "2027-01-03T22:00", // Hà Tĩnh
  "qn0101-v1": "2027-01-06T22:00", // Quảng Ninh
  "dn1202-v1": "2027-01-10T22:00", // Đồng Nai
  "ls255-v1": "2027-01-13T22:00", // Lạng Sơn
  "kh1201-v1": "2027-01-17T22:00", // Khánh Hòa
  "pt1203-v1": "2027-01-20T22:00" // Phú Thọ
};
window.SO_NGAY_KHOA = 7; // hết hạn thì khóa bấy nhiêu ngày rồi mở lại cho mọi người

/* Giờ lấy từ máy chủ, không theo đồng hồ của máy học sinh */
let lechGio = 0;
window.bayGio = () => Date.now() + lechGio;
window.layGio = async () => {
  try {
    const c = new AbortController(), t = setTimeout(() => c.abort(), 5000), r = await fetch(location.pathname + "?t=" + Date.now(), { method: "HEAD", cache: "no-store", signal: c.signal });
    clearTimeout(t); const d = Date.parse(r.headers.get("Date")); if (d) lechGio = d - Date.now();
  } catch (e) { }
};
window.docMay = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
window.ngayGio = t => { const d = new Date(t + 7 * 36e5), h = n => String(n).padStart(2, "0"); return `${h(d.getUTCHours())}:${h(d.getUTCMinutes())} ${["Chủ nhật", "thứ Hai", "thứ Ba", "thứ Tư", "thứ Năm", "thứ Sáu", "thứ Bảy"][d.getUTCDay()]} ${d.getUTCDate()}/${d.getUTCMonth() + 1}`; };
/* cd: "mo" ai cũng làm, xem giải ngay; "lam" đang giao; "nop" đã nộp, chờ hết hạn; "xem" hết hạn, đã nộp nên được xem giải; "khoa" hết hạn mà chưa nộp */
window.trangThai = key => {
  const h = HAN_NOP[key]; if (!h) return { cd: "mo" };
  const han = Date.parse(h + ":00+07:00"), mo = han + SO_NGAY_KHOA * 864e5, t = bayGio(), nop = !!(docMay(key + "-giao") || {}).nop;
  return { cd: t >= mo ? "mo" : t < han ? (nop ? "nop" : "lam") : nop ? "xem" : "khoa", han, mo, hanChu: ngayGio(han), moChu: ngayGio(mo) };
};
