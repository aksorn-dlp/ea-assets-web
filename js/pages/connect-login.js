// หน้าเชื่อมต่อแบบ "เข้าสู่ระบบด้วย GitHub" (แสดงเมื่อตั้งค่า AUTH_CLIENT_ID และ AUTH_WORKER_URL แล้ว)
// ใช้โครงการ์ดเดียวกับหน้ากุญแจ (cn-page / cn-card) มีทางเลือก "ใช้กุญแจแทน (วิธีเดิม)" ให้คนที่ยังไม่ย้าย

import { h, icon } from "../dom.js";
import { state, t, emit } from "../store.js";
import { startLogin } from "../auth.js";

let going = false;
// กดย้อนกลับจากหน้า GitHub: เบราว์เซอร์คืนหน้าเดิมทั้งหน้า ต้องเปิดปุ่มให้กดใหม่ได้
window.addEventListener("pageshow", (e) => { if (e.persisted && going) { going = false; emit(); } });

export function loginView(onUseKey) {
  const go = async () => {
    going = true; state.loginError = ""; emit();
    try { await startLogin(); } catch { going = false; state.loginError = "login.failed"; emit(); }
  };

  const aside = h("aside", { class: "cn-aside" },
    h("div", { class: "cn-brand" },
      h("img", { src: "assets/logo.svg", alt: "", width: 42, height: 42 }),
      h("span", { class: "brand-name", translate: "no" }, h("b", null, t("site.brand")), h("span", null, t("site.brandSub"))),
    ),
    h("div", { class: "cn-head" }, h("h1", null, t("cn.loginTitle")), h("span", null, t("cn.loginSub"))),
  );

  const body = h("div", { class: "cn-body" },
    h("h2", null, t("cn.loginHead")),
    h("p", null, t("cn.loginText")),
    state.loginError ? h("span", { class: "cn-err", role: "alert" }, t(state.loginError)) : null,
    h("div", { class: "cn-safe" }, icon("lock"), h("span", null, t("cn.loginSafe"))),
  );

  const foot = h("div", { class: "cn-foot" },
    h("span", { class: "cn-note" }, t("cn.loginNote")),
    h("div", { class: "cn-foot-btns" },
      h("button", { class: "btn btn-secondary", type: "button", dataset: { key: "cn-use-key" }, onClick: onUseKey }, t("cn.useKey")),
      h("button", { class: "btn btn-primary", type: "button", disabled: going, dataset: { key: "cn-login" }, onClick: go },
        going ? t("cn.loginGoing") : t("cn.loginBtn")),
    ),
  );

  return h("div", { class: "cn-page" }, h("div", { class: "cn-card" }, aside, h("section", { class: "cn-main" }, body, foot)));
}
