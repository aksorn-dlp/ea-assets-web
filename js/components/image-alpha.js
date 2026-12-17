// ดูว่าภาพ "มีส่วนโปร่งใสจริง" ไหม โดยวาดลงผืนผ้าใบแล้วอ่านค่าความทึบของทุกพิกเซล
// เพราะ PNG ที่ส่งออกจากโปรแกรมทั่วไปมักเก็บความโปร่งใสได้ แม้ทุกพิกเซลจะทึบ 100%
// ภาพใหญ่ย่อขนาดก่อน (ขอบยาวสุด 1024 px) ส่วนโปร่งใสจะยังเหลือร่องรอยให้เห็นหลังย่อ

const MAX_EDGE = 1024;

// คืนค่า true / false · อ่านไม่ได้ = null
export function imageHasAlpha(img) {
  try {
    const w0 = img.naturalWidth, h0 = img.naturalHeight;
    if (!w0 || !h0) return null;
    const k = Math.min(1, MAX_EDGE / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const c = document.createElement("canvas");
    c.width = w; c.height = h;
    const ctx = c.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 255) return true;
    return false;
  } catch {
    return null;
  }
}
