// การ์ดไฟล์
// - recentCard: "เพิ่งเข้าคลัง" ในหน้าแรก (ภาพ → รหัสตัวใหญ่สีม่วง → ชื่อ)
// - libraryCard: หน้าคลังสื่อ (ภาพ → รหัสตัวหนา + ปุ่ม "คัดลอก" → ชื่อและหมวดย่อย)

import { h, icon, swapLabel } from "../dom.js";
import { state, t, isNew, sizeText, durationText, copyText, roleName, memberName } from "../store.js";
import { subInfo } from "../categories.js";
import { thumb } from "./thumb.js";

export function gradeText(grades, all) {
  if (!grades?.length || grades.length === all.length) return t("lib.allGrades");
  const ix = grades.map((g) => all.indexOf(g));
  const run = ix.every((n, i) => !i || n === ix[i - 1] + 1);
  if (!run || grades.length === 1) return grades.join(", ");
  const a = grades[0], b = grades[grades.length - 1];
  return a.split(".")[0] === b.split(".")[0] ? a + "–" + b.split(".")[1] : a + "–" + b;
}

export const metaShort = (a) => (a.duration ? durationText(a.duration) : sizeText(a.bytes));

export function libraryCard(asset, { selected, onPick, blobUrl } = {}) {
  const sub = subInfo(asset.sub);
  const copied = state.ui.copied === "code-" + asset.code;
  const playable = !!asset.duration && asset.sub !== "brand/templates";
  const hasSource = !!(asset.sourceFile || asset.sourceLink);
  const codeEl = h("span", { class: "lib-code", translate: "no", dataset: { select: "code-" + asset.code } }, asset.code);
  const motionBadge = asset.motion === "animated" ? (asset.format === "GIF" ? "GIF" : "SPRITE") : "";
  const ori = asset.orientation;

  return h("div", { class: "lib-item" + (selected ? " selected" : "") },
    h("button", {
      class: "lib-thumb",
      type: "button",
      "aria-label": t("card.open") + " " + asset.code + " " + asset.name,
      "aria-current": selected ? "true" : null,
      dataset: { key: "card-" + asset.code },
      onClick: () => onPick?.(asset),
    },
      thumb(asset, { blobUrl }),
      isNew(asset) ? h("span", { class: "badge-new corner-tl" }, t("card.new")) : null,
      asset.role ? h("span", { class: "badge-role corner-tr", title: t("card.std") + ": " + roleName(asset.role) }, icon("bookmark")) : null,
      h("span", { class: "thumb-meta" }, metaShort(asset)),
      motionBadge
        ? h("span", { class: "thumb-motion" }, icon("play"), motionBadge)
        : ori ? h("span", { class: "thumb-ori", title: ori === "portrait" ? "ใช้กับคลิปแนวตั้ง 9:16" : "ใช้กับคลิปแนวนอน 16:9" },
          h("span", { class: "ori-box " + ori, "aria-hidden": "true" }), t("f.oriShort." + ori)) : null,
      playable ? h("span", { class: "play-dot", "aria-hidden": "true" }, icon("play")) : null,
      h("span", { class: "hover-cap", "aria-hidden": "true" }, h("b", null, asset.name), h("span", null, asset.usage || sub?.label || "")),
    ),
    h("div", { class: "lib-code-row" },
      codeEl,
      h("button", {
        class: "copy-btn" + (copied ? " done" : ""),
        type: "button",
        "aria-label": copied ? t("copy.ariaDone", { code: asset.code }) : t("copy.aria", { code: asset.code }),
        title: copied ? t("copy.ariaDone", { code: asset.code }) : t("copy.aria", { code: asset.code }),
        dataset: { key: "copy-" + asset.code },
        onClick: () => copyText("code-" + asset.code, asset.code, "code-" + asset.code),
      }, icon(copied ? "check" : "copy"), swapLabel([t("copy.btn"), t("copy.done")], copied ? 1 : 0)),
    ),
    state.prefs.cap ? h("span", { class: "lib-cap" },
      h("span", { class: "lib-name" }, asset.name),
      h("span", { class: "lib-line" }, [sub?.label, gradeText(asset.grades, state.grades), hasSource ? t("lib.hasSource") : null].filter(Boolean).join(" · ")),
      asset.uploadedBy ? h("span", { class: "lib-by", title: t("d.byAccount", { login: asset.uploadedBy }) }, icon("user"), t("card.by", { name: memberName(asset.uploadedBy) })) : null,
    ) : null,
  );
}

export function badges(asset) {
  const sub = subInfo(asset.sub);
  return h("div", { class: "card-badges" },
    h("span", { class: "badge-sub" }, sub?.label ?? asset.sub),
    isNew(asset) ? h("span", { class: "badge-new" }, t("card.new")) : null,
    asset.role ? h("span", { class: "badge-role", title: t("card.std") + ": " + asset.role }, icon("bookmark")) : null,
  );
}

export function recentCard(asset, { onOpen, blobUrl } = {}) {
  const playable = !!asset.duration && asset.sub !== "brand/templates";
  return h("button", {
    class: "card",
    type: "button",
    "aria-label": t("card.open") + " " + asset.code + " " + asset.name,
    dataset: { key: "recent-" + asset.code },
    onClick: () => onOpen?.(asset),
  },
    h("div", { class: "card-media" },
      thumb(asset, { blobUrl }),
      badges(asset),
      playable ? h("span", { class: "play-dot", "aria-hidden": "true" }, icon("play")) : null,
    ),
    h("div", { class: "card-body" },
      h("div", { class: "card-code-row" },
        h("span", { class: "card-code", translate: "no" }, asset.code),
        h("span", { class: "card-meta" }, asset.duration ? durationText(asset.duration) : sizeText(asset.bytes)),
      ),
      h("span", { class: "card-name" }, asset.name),
    ),
  );
}
