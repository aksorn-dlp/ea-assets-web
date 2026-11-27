// ขั้นตอนล็อกอินด้วย GitHub หลัง GitHub พากลับมาที่เว็บ (มี ?code=…&state=… ใน URL)
// ลำดับ: ล้าง URL → ตรวจ state → ส่งรหัสให้ตัวกลางแลกบัตรผ่าน → ตรวจว่าบัญชีนี้เข้าคลังได้ → เก็บบัตรผ่าน
// ถ้าบัญชีไม่ได้อยู่ในทีม English Arena จะไม่เก็บอะไรไว้เลย และบอกผู้ใช้ชัดว่าต้องทำอะไรต่อ

import { authEnabled, takePending, exchangeCode, saveSession, clearSession } from "./auth.js";
import { testAppAccess, GitHubError } from "./github.js";
import { state } from "./store.js";

export const hasLoginCallback = () => {
  if (!authEnabled()) return false;
  const q = new URLSearchParams(location.search);
  return q.has("code") || q.has("error");
};

export async function completeLoginFromUrl() {
  if (!hasLoginCallback()) return;
  const q = new URLSearchParams(location.search);
  // ล้าง ?code=… ออกจาก URL ทันที ไม่ให้รหัสค้างในประวัติเบราว์เซอร์ (รหัสใช้ได้ครั้งเดียวอยู่แล้ว)
  history.replaceState(null, "", location.pathname + location.hash);

  const pending = takePending();
  if (q.get("error")) { state.loginError = q.get("error") === "access_denied" ? "login.denied" : "login.failed"; return; }
  if (!pending || pending.state !== q.get("state")) { state.loginError = "login.stateBad"; return; }

  try {
    const data = await exchangeCode(q.get("code"), pending.verifier);
    await testAppAccess(data.access_token);
    saveSession(data);
    state.loginError = "";
    // ล็อกอินเสร็จแล้ว ไม่ค้างอยู่หน้าเชื่อมต่อ
    if (/^#\/(connect|renew)/.test(location.hash)) history.replaceState(null, "", location.pathname + "#/home");
  } catch (e) {
    clearSession();
    console.warn("login", e.kind || "", e.message || e); // รายละเอียดภาษาอังกฤษไว้ดูตอนแก้ปัญหา ไม่โชว์ผู้ใช้
    state.loginError = e instanceof GitHubError || e.kind === "offline" ? e.message : "login.failed";
  }
}
