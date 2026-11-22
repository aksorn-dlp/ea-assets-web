// หน้าถังขยะ: รหัส · ชื่อ · ลบโดยใคร เมื่อไร · "ลบถาวรใน n วัน" · ปุ่มกู้คืน / ลบถาวร (ยืนยันอีกครั้ง)

import { h } from "../dom.js";
import { t, trashItems, whenText, daysAgo, setUi, saving } from "../store.js";
import { restoreAsset, purgeAsset } from "../actions.js";
import { subInfo } from "../categories.js";
import { thumb } from "../components/thumb.js";

function askPurge(x) {
  setUi({
    confirm: {
      title: t("tr.purgeTitle"),
      code: x.code,
      name: x.name,
      points: [t("tr.purgeP1"), t("tr.purgeP2"), t("tr.purgeP3", { code: x.code })],
      blocked: "",
      btn: t("tr.purge"),
      go: () => saving(() => purgeAsset(x), t("tr.purged", { code: x.code })),
    },
  });
}

export function trashPage() {
  const items = trashItems();
  return h("div", { class: "page-scroll" },
    h("div", { class: "simple-page" },
      h("div", { class: "page-head" },
        h("h1", null, t("tr.title") + " ", h("span", { class: "h1-count" }, t("tr.count", { n: items.length }))),
        h("p", null, t("tr.lead")),
      ),
      items.length
        ? h("div", { class: "trash-list" }, items.map((x) => {
            const left = Math.max(0, 30 - daysAgo(x.deletedAt));
            return h("div", { class: "trash-row" },
              h("div", { class: "trash-thumb" }, thumb({ ...x, path: x.trashPath || x.path })),
              h("div", { class: "trash-text" },
                h("span", { class: "trash-title" }, h("b", { translate: "no" }, x.code), " · " + x.name),
                h("span", { class: "trash-line" },
                  t("tr.line", { sub: subInfo(x.sub)?.label ?? x.sub, by: x.deletedBy || "—", when: whenText(x.deletedAt) })
                  + (x.sourceType ? t("tr.withSource", { type: x.sourceType.toUpperCase() }) : "")),
              ),
              h("span", { class: "trash-days" + (left <= 3 ? " soon" : "") }, t("tr.days", { n: left })),
              h("button", {
                class: "btn btn-secondary trash-btn", type: "button", dataset: { key: "tr-restore-" + x.code }, "aria-label": t("tr.restore") + " " + x.code + " " + x.name,
                onClick: () => saving(() => restoreAsset(x), t("toast.restored", { code: x.code })),
              }, t("tr.restore")),
              h("button", { class: "btn btn-secondary trash-btn danger", type: "button", dataset: { key: "tr-purge-" + x.code }, "aria-label": t("tr.purge") + " " + x.code + " " + x.name, onClick: () => askPurge(x) }, t("tr.purge")),
            );
          }))
        : h("div", { class: "dashed-empty" }, t("tr.empty")),
    ),
  );
}
