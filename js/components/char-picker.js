// ช่องเลือกตัวละคร (ใช้ในหน้าต่างเพิ่มไฟล์ และกล่องแก้คำอธิบาย)
// ปุ่มชื่อตัวละครจากรายชื่อกลาง (tags.json → characters) กดเพื่อเลือก/เอาออก เลือกได้หลายตัว
// ไม่มีช่องพิมพ์เอง กันชื่อซ้ำหรือสะกดต่างกัน ("William" กับ "william") · ชื่อใหม่ให้ผู้ดูแลเพิ่มที่ จัดการคลัง › ตัวละคร

import { h } from "../dom.js";
import { t, characterList } from "../store.js";

// chars: ชื่อที่เลือกอยู่ · onChange(newChars) · required: หมวดตัวละครต้องเลือกอย่างน้อย 1 · keyPrefix: แยก data-key ระหว่างหน้าต่าง
export function charPicker({ chars, onChange, required = false, keyPrefix = "ch" }) {
  // ชื่อที่ไฟล์นี้ใช้อยู่แต่ไม่อยู่ในรายชื่อกลาง (ไฟล์เก่า) ยังแสดงให้เอาออกได้
  const names = [...new Set([...characterList(), ...chars])];
  return h("div", { class: "char-field", role: "group", "aria-label": t("ch.label") },
    h("span", { class: "field-label" }, t("ch.label") + " ",
      h("span", { class: "muted" }, required ? t("ch.required") : t("ch.optional"))),
    names.length
      ? h("div", { class: "char-opts" }, names.map((n) => {
          const on = chars.includes(n);
          return h("button", {
            type: "button", "aria-pressed": on ? "true" : "false", translate: "no", dataset: { key: keyPrefix + "-" + n },
            onClick: () => onChange(on ? chars.filter((x) => x !== n) : [...chars, n]),
          }, n);
        }))
      : h("span", { class: "muted small" }, t("ch.empty")),
  );
}
