// แถบแจ้งผลด้านล่างกลางจอ (เช่น "ย้าย BG 002 ไปถังขยะแล้ว · เลิกทำ")
// ข้อความถูกอ่านให้โปรแกรมอ่านหน้าจอผ่าน <div id="live"> (store.js → announce) แถบนี้จึงไม่ต้องเป็น live region เอง
// ชี้เมาส์หรือโฟกัสที่แถบ = หยุดนับเวลา จะได้กด "เลิกทำ" ทัน

import { h } from "../dom.js";
import { state, t, closeToast, pauseToast, resumeToast } from "../store.js";

export function toastBar() {
  const tt = state.ui.toast;
  return h("div", {
    class: "toast", hidden: !tt, dataset: tt ? { anim: "toast" } : null,
    onMouseenter: pauseToast, onMouseleave: resumeToast, onFocusin: pauseToast, onFocusout: resumeToast,
  },
    tt ? h("span", { class: "toast-text" }, tt.text) : null,
    tt?.undo ? h("button", { type: "button", dataset: { key: "toast-undo" }, onClick: () => { closeToast(); tt.undo(); } }, t("toast.undo")) : null,
  );
}
