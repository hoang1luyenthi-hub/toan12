// Dán link Google Apps Script (kết thúc bằng /exec) vào giữa hai dấu nháy để bật nút nộp điểm.
window.LINK_THU_DIEM = "https://script.google.com/macros/s/AKfycbzgHJqTSVBsLORnbe3zMcOcymfLkXaHZLL7bQZg-RbCF-435bWbu__6qKKigNtMuPp9/exec";

/* ============ LỊCH NỘP BÀI: đổi hạn thì chỉ sửa ở đây (giờ Việt Nam). Hạn chỉ để ghi nhận đúng hạn hay trễ, không khóa đề. ============ */
window.HAN_NOP = {
  "tn204-v1": "2026-12-30T22:00", // Tây Ninh
  "ht2026-v1": "2027-01-03T22:00", // Hà Tĩnh
  "qn0101-v1": "2027-01-06T22:00", // Quảng Ninh
  "dn1202-v1": "2027-01-10T22:00", // Đồng Nai
  "ls255-v1": "2027-01-13T22:00", // Lạng Sơn
  "kh1201-v1": "2027-01-17T22:00", // Khánh Hòa
  "pt1203-v1": "2027-01-20T22:00", // Phú Thọ
  "tq1205-v1": "2027-01-24T22:00" // Tuyên Quang
};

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
/* hạn của một đề: { han, hanChu, qua }, hoặc null nếu đề không có hạn */
window.hanCua = key => { const h = HAN_NOP[key]; if (!h) return null; const han = Date.parse(h + ":00+07:00"); return { han, hanChu: ngayGio(han), qua: bayGio() > han }; };
