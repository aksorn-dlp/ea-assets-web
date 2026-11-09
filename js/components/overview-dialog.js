// หน้าต่างลอย "ภาพรวมคลังทุกหมวด": จำนวนไฟล์ครบทุกหมวดย่อยในหน้าเดียว (เปิดจากลิงก์ "ดูทุกหมวด" ในหน้าแรก)
// 4 คอลัมน์ ภาพ · เสียง · วิดีโอ · แบรนด์และ CI · กดชื่อหมวด = เข้าคลังสื่อพร้อมกรอง · ปิดด้วย ✕ / Esc / กดพื้นหลัง
// ตัวเลขนับตามระดับชั้นที่เลือกบนแถบบน (เหมือนการ์ดในหน้าแรก)

import { h, icon } from "../dom.js";
import { state, t, setUi, countIn } from "../store.js";
import { KINDS, subsOf, catKey } from "../categories.js";

export function overviewDialog() {
  if (!state.ui.overview) return null;
  const close = () => setUi({ overview: false });
  const link = (cat, cls, children, label) => h("a", {
    class: cls, href: "#/library?cat=" + cat, dataset: { key: "ov-" + cat }, "aria-label": label, onClick: close,
  }, children);

  return h("div", { class: "overlay", dataset: { anim: "overview" }, onMousedown: (e) => { if (e.target === e.currentTarget) close(); } },
    h("section", { class: "overview-dlg", role: "dialog", "aria-modal": "true", "aria-labelledby": "ov-title" },
      h("div", { class: "rules-head" },
        h("div", null,
          h("h2", { id: "ov-title" }, t("ov.title")),
          h("span", null, t("ov.lead", { n: countIn("all"), s: countIn("std") })),
        ),
        h("button", { class: "d-close", type: "button", "aria-label": t("ov.close"), dataset: { key: "ov-close" }, onClick: close }, icon("close")),
      ),
      h("div", { class: "ov-grid" }, KINDS.map((k) => {
        const total = countIn(k.key);
        return h("div", { class: "ov-col" },
          link(k.key, "ov-kind", [
            h("span", { class: "type-icon " + k.key }, icon(k.key)),
            h("span", { class: "type-text" }, h("b", null, k.label), h("span", null, total + " " + t("home.files"))),
          ], t("home.subAria", { name: k.label, n: total })),
          h("div", { class: "ov-subs" }, subsOf(k.key).map((s) => {
            const cat = catKey(s.sub), n = countIn(cat);
            return link(cat, "cat-sub" + (n ? "" : " zero"),
              [h("span", { class: "cat-sub-name" }, s.label), h("span", { class: "cat-sub-n" }, String(n))],
              t("home.subAria", { name: s.label, n }));
          })),
        );
      })),
    ),
  );
}
