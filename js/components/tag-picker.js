// ช่องแท็กในหน้าต่างเพิ่มไฟล์: ชิปแท็กที่เลือก + ช่องพิมพ์แท็กใหม่ (กด Enter) + ปุ่ม "+ เลือก"
// ปุ่ม "+ เลือก" เปิดรายการ 3 กลุ่มจาก tags.json (กดซ้ำเพื่อเอาออก)
// แท็กที่พิมพ์ตรงกับ aliases ใน tags.json จะถูกเปลี่ยนเป็นแท็กหลักให้เอง

import { h, icon } from "../dom.js";
import { state, t } from "../store.js";

// tags: array ที่แก้ได้ · onChange(newTags) · open/onToggle: เมนูเปิดอยู่ไหม
export function tagPicker({ tags, draft, open, onChange, onDraft, onToggle, idPrefix = "up" }) {
  const inputId = idPrefix + "-tag-input"; // หน้าต่างเพิ่มไฟล์กับกล่องแก้คำอธิบายใช้ id คนละตัว
  const aliases = state.tags.aliases || {};
  const add = (raw) => {
    const v = (aliases[raw.trim()] || raw.trim());
    if (v && !tags.includes(v)) onChange([...tags, v]);
  };

  return h("div", { class: "tag-field" },
    h("label", { for: inputId, class: "field-label" }, t("up.tags") + " ", h("span", { class: "muted" }, t("up.tagsNote"))),
    h("div", { class: "tag-box" },
      tags.map((tg) => h("span", { class: "tag-chip" }, tg,
        h("button", {
          type: "button", "aria-label": t("up.tagRemove", { t: tg }), dataset: { key: "tag-x-" + tg },
          // ลบชิปแล้วปุ่มหายไป: ย้ายโฟกัสไปช่องพิมพ์แท็ก ไม่ให้โฟกัสหลุดออกนอกหน้าต่าง
          onClick: () => { onChange(tags.filter((x) => x !== tg)); document.getElementById(inputId)?.focus(); },
        }, icon("close")))),
      h("input", {
        id: inputId,
        name: "tag",
        autocomplete: "off",
        placeholder: t("up.tagPh"),
        value: draft,
        dataset: { key: inputId },
        onInput: (e) => onDraft(e.target.value),
        onKeydown: (e) => {
          if (e.key === "Enter") { e.preventDefault(); add(e.target.value); onDraft(""); }
          if (e.key === "Backspace" && !e.target.value && tags.length) onChange(tags.slice(0, -1));
        },
      }),
      h("button", {
        class: "tag-pick",
        type: "button",
        "aria-haspopup": "true",
        "aria-expanded": open ? "true" : "false",
        dataset: { key: "tag-pick" },
        onClick: onToggle,
      }, t("up.tagPick")),
    ),
    open ? h("div", { class: "tag-menu", role: "group", "aria-label": t("up.tagMenu") },
      (state.tags.groups || []).map((g) => h("div", { class: "tag-group" },
        h("span", { class: "tag-group-name" }, g.name),
        h("div", { class: "tag-group-items" }, g.tags.map((tg) => {
          const on = tags.includes(tg);
          return h("button", {
            type: "button",
            "aria-pressed": on ? "true" : "false",
            dataset: { key: "tag-opt-" + tg },
            onClick: () => onChange(on ? tags.filter((x) => x !== tg) : [...tags, tg]),
          }, tg);
        })),
      )),
      h("div", { class: "tag-menu-foot" },
        h("span", null, t("up.tagHelp")),
        h("button", { class: "btn btn-primary", type: "button", dataset: { key: "tag-done" }, onClick: onToggle }, t("up.tagDone")),
      ),
    ) : null,
  );
}
