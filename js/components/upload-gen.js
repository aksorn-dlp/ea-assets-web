// ส่วน "ข้อมูลการเจน (ไม่บังคับ)" ในหน้าต่างเพิ่มไฟล์ (แยกจาก upload.js ให้ไฟล์ไม่ยาวเกิน)
// สำหรับคนที่เจนภาพเอง (เช่น ใน Magnific) แล้วเพิ่มไฟล์ผ่านเว็บ: กรอก prompt ไว้ ทีมจะคัดลอกไปเจนซ้ำได้
// ปกติพับเก็บไว้ · ไม่กรอกอะไร = ไม่มีข้อมูลการเจน (เหมือนเดิม)

import { h, icon } from "../dom.js";
import { t } from "../store.js";

// ค่าเริ่มต้น (รวมเข้ากับค่าของหน้าต่างเพิ่มไฟล์)
export const genFresh = () => ({ genOpen: false, genTool: "", genModel: "", genPrompt: "", genNeg: "" });

const clean = (s) => (s || "").trim();
export const genHasInput = (U) => [U.genTool, U.genModel, U.genPrompt, U.genNeg].some((v) => clean(v));

// ค่าที่จะเขียนลง .meta.json: prompt อยู่ชั้นบนสุด (แบบเดียวกับที่ Claude ส่งเข้าคลัง) · generation ช่องที่ไม่รู้ = null
export function genMeta(U) {
  if (!genHasInput(U)) return { prompt: null, generation: null };
  return {
    prompt: clean(U.genPrompt) || null,
    generation: {
      tool: clean(U.genTool) || null, model: clean(U.genModel) || null, negativePrompt: clean(U.genNeg) || null,
      refs: [], settings: { aspect: null, resolution: null, seed: null, creationId: null },
      style: null, credits: null, attempts: null, generatedAt: null,
    },
  };
}

// onToggle: กาง/พับ · ช่องพิมพ์เก็บค่าลง U ตรง ๆ (ไม่วาดหน้าใหม่ทุกตัวอักษร)
export function genBox(U, onToggle) {
  const input = (key, label, ph, list) => h("label", { class: "field" }, h("span", { class: "field-label" }, label),
    h("input", { name: key, autocomplete: "off", spellcheck: "false", placeholder: ph, list: list || null, value: U[key], dataset: { key: "up-" + key }, onInput: (e) => { U[key] = e.target.value; } }));
  return h("div", { class: "up-gen" },
    h("button", {
      class: "up-gen-btn", type: "button", "aria-expanded": U.genOpen ? "true" : "false", "aria-controls": "up-gen-body", dataset: { key: "up-gen" },
      onClick: onToggle,
    }, h("span", null, h("b", null, t("up.gen")), " ", h("span", { class: "muted" }, t("up.optional"))),
      !U.genOpen && genHasInput(U) ? h("span", { class: "up-gen-filled" }, t("up.genFilled")) : null,
      icon("chevron", "icon chev" + (U.genOpen ? " up" : ""))),
    U.genOpen ? h("div", { class: "up-gen-body", id: "up-gen-body" },
      h("span", { class: "up-hint" }, t("up.genNote")),
      h("datalist", { id: "up-gen-tools" }, ["Magnific", "GPT Images (Codex)", "Midjourney", "Firefly"].map((v) => h("option", { value: v }))),
      h("div", { class: "up-two" },
        input("genTool", t("up.genTool"), "Magnific", "up-gen-tools"),
        input("genModel", t("up.genModel"), t("up.genModelPh")),
      ),
      h("label", { class: "field" }, h("span", { class: "field-label" }, "Prompt"),
        h("textarea", { name: "genPrompt", rows: 3, spellcheck: "false", placeholder: t("up.genPromptPh"), dataset: { key: "up-genPrompt" }, onInput: (e) => { U.genPrompt = e.target.value; } }, U.genPrompt)),
      input("genNeg", "Negative prompt", t("up.genNegPh")),
    ) : null,
  );
}
