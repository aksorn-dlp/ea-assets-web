// แถบแจ้งผลด้านล่างกลางจอ (เช่น "ย้าย BG 002 ไปถังขยะแล้ว · เลิกทำ")

import { h } from "../dom.js";
import { state, t, closeToast } from "../store.js";

export function toastBar() {
  const tt = state.ui.toast;
  return h("div", { class: "toast", role: "status", "aria-live": "polite", hidden: !tt, dataset: tt ? { anim: "toast" } : null },
    tt ? tt.text : "",
    tt?.undo ? h("button", { type: "button", dataset: { key: "toast-undo" }, onClick: () => { closeToast(); tt.undo(); } }, t("toast.undo")) : null,
  );
}
