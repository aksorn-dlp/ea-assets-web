// จัดการคลัง › แท็ก (เฉพาะผู้ดูแล)
// ซ้าย: แท็กรอตรวจ กดได้ 3 แบบ รับเข้ารายการ / รวมกับแท็กเดิม / ไม่ใช้ · ขวา: รายการแท็กตอนนี้ แยก 3 กลุ่ม

import { h } from "../dom.js";
import { state, t, newTags, whenText, setUi, saving } from "../store.js";
import { usedBy } from "../admin.js";
import { acceptTag, mergeTag, dropTag } from "../actions.js";
import { adminHead } from "./admin-standard.js";

export function adminTagsPage() {
  const pend = newTags();
  const busy = !!state.ui.saving; // บันทึกทีละอย่าง: ปิดปุ่มระหว่างบันทึก ไม่ให้กดแล้วเงียบ
  const open = state.ui.tagAct || "";
  const groups = state.tags.groups || [];
  const allTags = groups.flatMap((g) => g.tags);
  const justAdded = state.tags.justAdded || [];

  const rows = pend.map((p) => {
    const codes = usedBy(p.tag);
    const addOpen = open === "add:" + p.tag;
    const mergeOpen = open === "merge:" + p.tag;
    const tog = (m) => setUi({ tagAct: open === m + ":" + p.tag ? "" : m + ":" + p.tag });
    return h("div", { class: "pend-row" },
      h("div", { class: "pend-top" },
        h("span", { class: "pend-tag" }, p.tag),
        h("span", { class: "spacer" }),
        h("button", { class: "btn-small" + (addOpen ? " on" : ""), type: "button", disabled: busy, "aria-expanded": addOpen ? "true" : "false", dataset: { key: "tg-add-" + p.tag }, onClick: () => tog("add") }, t("tg.accept")),
        h("button", { class: "btn-small" + (mergeOpen ? " on" : ""), type: "button", disabled: busy, "aria-expanded": mergeOpen ? "true" : "false", dataset: { key: "tg-merge-" + p.tag }, onClick: () => tog("merge") }, t("tg.merge")),
        h("button", {
          class: "btn-small danger", type: "button", disabled: busy, dataset: { key: "tg-drop-" + p.tag },
          // เอาแท็กออกจากหลายไฟล์พร้อมกัน ย้อนกลับเองไม่ได้ จึงถามก่อน
          onClick: () => { const n = codes.length; if (n && !confirm(t("tg.confirmDrop", { t: p.tag, n }))) return; setUi({ tagAct: "" }); saving(() => dropTag(p.tag), t("tg.toastDrop", { t: p.tag, n })); },
        }, t("tg.drop")),
      ),
      h("div", { class: "pend-text" },
        p.hint ? h("span", null, p.hint) : null,
        h("span", { class: "muted" }, t("tg.meta", { by: p.by || "—", when: whenText(p.at), n: codes.length }) + (codes.length ? " (" + codes.join(", ") + ")" : "")),
      ),
      addOpen ? h("div", { class: "pend-pick" },
        h("span", { class: "pend-pick-label" }, t("tg.putIn")),
        groups.map((g) => h("button", {
          class: "btn-small" + (p.suggestGroup === g.id ? " on" : ""), type: "button", disabled: busy, dataset: { key: "tg-group-" + g.id },
          onClick: () => { setUi({ tagAct: "" }); saving(() => acceptTag(p.tag, g.id), t("tg.toastAdd", { t: p.tag, g: g.name })); },
        }, g.name + (p.suggestGroup === g.id ? t("tg.suggest") : ""))),
      ) : null,
      mergeOpen ? h("div", { class: "pend-pick col" },
        h("span", { class: "pend-pick-label" }, t("tg.mergeHelp")),
        h("div", { class: "pill-list" }, allTags.map((x) => h("button", {
          class: "pill" + (p.suggestMerge === x ? " on" : ""), type: "button", disabled: busy, dataset: { key: "tg-into-" + x },
          onClick: () => { const n = codes.length; setUi({ tagAct: "" }); saving(() => mergeTag(p.tag, x), t("tg.toastMerge", { t: p.tag, to: x, n })); },
        }, x))),
      ) : null,
    );
  });

  return h("div", { class: "page-scroll" },
    h("div", { class: "simple-page" },
      adminHead("admin-tags"),
      h("p", { class: "page-lead" }, t("tg.lead")),
      h("div", { class: "tags-cols" },
        h("section", { class: "tags-col" },
          h("h2", null, t("tg.pending") + " ", h("span", { class: "h2-count" }, t("tg.count", { n: pend.length }))),
          pend.length ? h("div", { class: "pend-list" }, rows) : h("div", { class: "dashed-empty" }, t("tg.none")),
        ),
        h("section", { class: "tags-col" },
          h("h2", null, t("tg.current") + " ", h("span", { class: "h2-count" }, t("tg.currentNote", { n: allTags.length }))),
          h("div", { class: "tag-sets" }, groups.map((g) => h("div", { class: "tag-set" },
            h("span", { class: "tag-set-name" }, g.name + " · " + g.tags.length),
            h("div", { class: "pill-list" }, g.tags.map((x) => h("span", { class: "pill static" + (justAdded.includes(x) ? " on" : "") }, x + (justAdded.includes(x) ? t("tg.new") : "")))),
          ))),
        ),
      ),
    ),
  );
}
