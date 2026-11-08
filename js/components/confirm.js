// หน้าต่างยืนยันก่อนลบ บอกรหัส ชื่อ และผลที่จะเกิด ปุ่มยืนยันสีแดง
// ของมาตรฐาน (มี role) ลบไม่ได้ บอกให้เปลี่ยนไฟล์ในช่องนั้นก่อน และไม่มีปุ่มยืนยัน

import { h } from "../dom.js";
import { state, t, setUi, toast, navigate, roleName, saving, trashItems } from "../store.js";
import { trashAsset, restoreAsset } from "../actions.js";

export function askTrash(a) {
  const points = [t("cf.trashP1"), t("cf.trashP2"), t("cf.trashP3", { code: a.code })];
  if (a.sourceFile || a.sourceLink) points.push(t("cf.trashP4", { type: (a.sourceType || "").toUpperCase() }));
  setUi({
    confirm: {
      title: t("cf.trashTitle"),
      code: a.code,
      name: a.name,
      points,
      blocked: a.role ? t("cf.trashBlocked", { role: roleName(a.role) }) : "",
      btn: t("cf.trashBtn"),
      go: async () => {
        const ok = await saving(() => trashAsset(a, state.login || t("trash.you")), t("toast.trashed", { code: a.code }), {
          // เลิกทำภายใน 5 วินาที = ย้ายกลับจากถังขยะ
          undo: () => {
            const x = trashItems().find((y) => y.code === a.code);
            if (x) saving(() => restoreAsset(x), t("toast.restored", { code: a.code }));
          },
        });
        if (ok) {
          const p = { ...state.route.params };
          delete p.sel;
          navigate("library", p, { replace: true });
        }
      },
    },
  });
}

export function confirmDialog() {
  const cf = state.ui.confirm;
  if (!cf) return null;
  const close = () => setUi({ confirm: null });
  const dialog = h("section", { class: "confirm", role: "alertdialog", "aria-modal": "true", "aria-labelledby": "cf-title" },
    h("h2", { id: "cf-title" }, cf.title),
    h("span", { class: "cf-what", translate: "no" }, cf.code + " · " + cf.name),
    h("ul", null, cf.points.map((p) => h("li", null, p))),
    cf.blocked ? h("div", { class: "cf-block", role: "note" }, cf.blocked) : null,
    h("div", { class: "cf-actions" },
      h("button", { class: "btn btn-secondary neutral", type: "button", dataset: { key: "cf-cancel" }, onClick: close }, t("cf.cancel")),
      cf.blocked ? null : h("button", {
        class: "btn btn-danger",
        type: "button",
        dataset: { key: "cf-go" },
        onClick: () => { setUi({ confirm: null }); cf.go(); },
      }, cf.btn),
    ),
  );
  return h("div", { class: "overlay", dataset: { anim: "confirm" }, onClick: (e) => { if (e.target === e.currentTarget) close(); } }, dialog);
}
