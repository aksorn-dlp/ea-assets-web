// จัดการคลัง › ตัวละคร (เฉพาะผู้ดูแล)
// รายชื่อตัวละครกลาง (tags.json → characters) ที่ทุกคนเลือกตอนอัปโหลดและแก้คำอธิบาย
// เพิ่มชื่อใหม่ได้ · เอาออกได้เฉพาะชื่อที่ยังไม่มีไฟล์ใช้ · ชื่อที่ไฟล์ใช้อยู่แต่ไม่อยู่ในรายชื่อ (ไฟล์เก่า) กด "รับเข้ารายชื่อ" ได้
// ทุกการกด = 1 commit แก้ tags.json

import { h } from "../dom.js";
import { state, t, assets, setUi, saving, characterList, charsOf } from "../store.js";
import { saveCharacters } from "../actions.js";
import { adminHead } from "./admin-standard.js";

export function adminCharactersPage() {
  const list = characterList();
  const files = new Map();
  for (const a of assets()) for (const c of charsOf(a)) files.set(c, (files.get(c) || 0) + 1);
  const unlisted = [...files.keys()].filter((n) => !list.includes(n));
  const draft = state.ui.charDraft || "";
  const clean = draft.trim();
  const dup = clean && [...list, ...unlisted].some((n) => n.toLowerCase() === clean.toLowerCase());

  const add = async () => {
    if (!clean || dup) return;
    const ok = await saving(() => saveCharacters([...list, clean], "เพิ่มตัวละคร " + clean), t("chr.toastAdd", { name: clean }));
    if (ok && state.ui.charDraft === draft) setUi({ charDraft: "" }); // บันทึกไม่สำเร็จ ชื่อที่พิมพ์ยังอยู่
  };

  const row = (name, n, listed) => h("div", { class: "member-row" },
    h("div", { class: "member-who" },
      h("b", { translate: "no" }, name),
      h("span", { class: "muted" }, t("chr.files", { n }) + (listed ? "" : " · " + t("chr.unlisted"))),
    ),
    h("a", { class: "btn-small", href: "#/library?char=" + encodeURIComponent(name), dataset: { key: "chr-see-" + name }, "aria-label": t("chr.see") + " " + name }, t("chr.see")),
    listed
      ? h("button", {
          class: "btn-small danger", type: "button", disabled: n > 0, title: n > 0 ? t("chr.cantRemove", { n }) : null, "aria-label": t("chr.remove") + " " + name, dataset: { key: "chr-del-" + name },
          onClick: () => saving(() => saveCharacters(list.filter((x) => x !== name), "เอาตัวละคร " + name + " ออกจากรายชื่อ"), t("chr.toastDel", { name })),
        }, t("chr.remove"))
      : h("button", {
          class: "btn-small accent", type: "button", "aria-label": t("chr.accept") + " " + name, dataset: { key: "chr-accept-" + name },
          onClick: () => saving(() => saveCharacters([...list, name], "รับ " + name + " เข้ารายชื่อตัวละคร"), t("chr.toastAdd", { name })),
        }, t("chr.accept")),
  );

  return h("div", { class: "page-scroll" },
    h("div", { class: "simple-page" },
      adminHead("admin-chars"),
      h("p", { class: "page-lead" }, t("chr.lead")),
      h("div", { class: "char-add" },
        h("label", { class: "visually-hidden", for: "chr-new" }, t("chr.newLabel")),
        h("input", {
          id: "chr-new", name: "character-name", class: "member-input", type: "text", maxlength: "30", autocomplete: "off", spellcheck: "false",
          placeholder: t("chr.newPh"), value: draft, dataset: { key: "chr-new" },
          "aria-invalid": dup ? "true" : null, "aria-describedby": dup ? "chr-dup" : null,
          onInput: (e) => setUi({ charDraft: e.target.value }),
          onKeydown: (e) => { if (e.key === "Enter") add(); },
        }),
        h("button", { class: "btn btn-primary small", type: "button", disabled: !clean || dup, dataset: { key: "chr-add" }, onClick: add }, t("chr.add")),
        dup ? h("span", { class: "cn-err", id: "chr-dup" }, t("chr.dup", { name: clean })) : null,
      ),
      list.length || unlisted.length
        ? h("div", { class: "member-list" }, list.map((n) => row(n, files.get(n) || 0, true)), unlisted.map((n) => row(n, files.get(n), false)))
        : h("div", { class: "dashed-empty" }, t("chr.none")),
    ),
  );
}
