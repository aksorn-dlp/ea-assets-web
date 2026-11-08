// สร้างหน้าเว็บด้วย DOM ล้วน ข้อความทุกชิ้นใส่เป็น text node (เหมือน textContent)
// ห้ามใช้ innerHTML เพราะชื่อไฟล์ แท็ก และคำอธิบายมาจากผู้ใช้ทุกคน

import { ICONS } from "./icons.js";

const SVG_NS = "http://www.w3.org/2000/svg";

// h("button", { class: "btn", onClick: fn, "aria-label": "..." }, "ข้อความ", ลูกอื่น ๆ)
export function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  setProps(el, props);
  append(el, kids);
  return el;
}

export function setProps(el, props) {
  if (!props) return el;
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "style") {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith("--")) el.style.setProperty(sk, sv);
        else el.style[sk] = sv;
      }
    } else if (k === "dataset") Object.assign(el.dataset, v);
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "value") el.value = v;
    else if (k === "checked") el.checked = !!v;
    else if (v === true) el.setAttribute(k, "");
    else el.setAttribute(k, String(v));
  }
  return el;
}

export function append(el, kids) {
  for (const c of kids.flat(Infinity)) {
    if (c === null || c === undefined || c === false || c === "") continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

// ไอคอนจาก icons.js เช่น icon("home")
export function icon(name, cls = "icon") {
  const spec = ICONS[name];
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", spec?.viewBox || "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("class", cls);
  if (!spec) return svg;
  if (spec.stroke) {
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", String(spec.stroke));
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
  } else {
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("fill-rule", "evenodd");
  }
  for (const part of spec.parts || [{ d: spec.d }]) {
    const tag = part.tag || "path";
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(part)) if (k !== "tag") node.setAttribute(k, String(v));
    svg.append(node);
  }
  return svg;
}

// สร้าง SVG จากรายการรูปทรง [{ tag: "rect", x: 0, ... }]
export function svg(viewBox, shapes, attrs = {}) {
  const root = document.createElementNS(SVG_NS, "svg");
  root.setAttribute("viewBox", viewBox);
  root.setAttribute("aria-hidden", "true");
  for (const [k, v] of Object.entries(attrs)) root.setAttribute(k, String(v));
  for (const s of shapes) {
    const node = document.createElementNS(SVG_NS, s.tag || "path");
    for (const [k, v] of Object.entries(s)) {
      if (k === "tag" || k === "text") continue;
      node.setAttribute(k, String(v));
    }
    if (s.text) node.textContent = s.text;
    root.append(node);
  }
  return root;
}

// ข้อความในปุ่มที่สลับได้ (เช่น "คัดลอก" ↔ "คัดลอกแล้ว") โดยปุ่มกว้างเท่าเดิม
// วางทุกข้อความซ้อนกันในช่องเดียว แสดงแค่อันที่ใช้อยู่ ปุ่มจึงกว้างเท่าข้อความที่ยาวที่สุดเสมอ
export function swapLabel(labels, activeIndex) {
  return h("span", { class: "swap" },
    labels.map((text, i) => h("span", { class: i === activeIndex ? null : "swap-off", "aria-hidden": i === activeIndex ? null : "true" }, text)));
}

export function clear(el) {
  while (el.firstChild) el.firstChild.remove();
  return el;
}
