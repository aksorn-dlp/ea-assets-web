// ภาพเคลื่อนไหวตอนเปิด/ปิดแผงรายละเอียด
// หน้าวาดใหม่ทั้งหน้าทุกครั้ง และการ์ดเรียงแถวใหม่เพราะที่ว่างเปลี่ยน ถ้าไม่ช่วย จะเห็นภาพสลับที่ทันทีดูกระตุก
// - การ์ด: เอาภาพรวมแบบเดิมมาซ้อนไว้ข้างบนแล้วค่อย ๆ จางออก การ์ดแบบใหม่ข้างล่างแสดงเต็มตลอด หน้าจอจึงไม่วูบ
// - แผงตอนปิด: เอาแผงเดิมมาวางลอยไว้ให้เลื่อนออก (ตอนเปิดใช้ anim-in ใน layout.css)

const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
let ghost = null;

const cardsIn = (el) => new Map([...el.querySelectorAll("[data-key^='card-']")].map((c) => [c.dataset.key, c]));
const selectedKey = (root) => root.querySelector(".lib-item.selected [data-key^='card-']")?.dataset.key;

// เรียกก่อนล้างหน้า: จำแผง การ์ด และตำแหน่งไว้
export function captureLibrary(root) {
  const grid = root.querySelector(".lib-scroll");
  if (!grid || reduced.matches) return null;
  const panel = root.querySelector(".detail");
  const view = grid.getBoundingClientRect();
  const tops = new Map();
  for (const [key, el] of cardsIn(grid)) {
    const r = el.getBoundingClientRect();
    if (r.bottom > view.top && r.top < view.bottom) tops.set(key, r.top);
  }
  return {
    grid, view, tops, scroll: grid.scrollTop, selected: selectedKey(root),
    panel, rect: panel?.getBoundingClientRect(), panelScroll: panel?.querySelector(".d-scroll")?.scrollTop || 0,
  };
}

// เรียกหลังวาดหน้าใหม่และคืนตำแหน่งเลื่อนแล้ว
export function playLibraryMotion(root, before) {
  const open = !!root.querySelector(".detail");
  if (open) { ghost?.remove(); ghost = null; } // เปิดไฟล์อื่นต่อทันที: ไม่ต้องรอแผงเก่า
  const grid = root.querySelector(".lib-scroll");
  if (!before || !grid || open === !!before.panel) return;
  if (!open) slidePanel(before);
  if (Math.abs(grid.getBoundingClientRect().width - before.view.width) < 1) return; // จอเล็ก: แผงทับทั้งจอ การ์ดไม่ได้เรียงใหม่

  // การ์ดของไฟล์ที่เปิด/ปิดอยู่ระดับเดิมบนจอ คนดูจะไม่หลงตำแหน่ง
  alignTo(grid, before.selected || selectedKey(root), before.tops);
  crossfade(grid, before);
}

function alignTo(grid, key, tops) {
  const el = cardsIn(grid).get(key);
  if (el && tops.has(key)) grid.scrollTop += el.getBoundingClientRect().top - tops.get(key);
}

function crossfade(grid, { grid: old, view, tops, scroll }) {
  const lib = grid.parentElement;
  const box = lib.getBoundingClientRect();
  old.inert = true;
  old.setAttribute("aria-hidden", "true");
  old.removeAttribute("data-scroll");
  old.classList.add("lib-ghost");
  Object.assign(old.style, { left: view.left - box.left + "px", top: view.top - box.top + "px", width: view.width + "px", height: view.height + "px" });
  lib.append(old);
  old.scrollTop = scroll;
  const first = tops.keys().next().value;
  if (first) alignTo(old, first, tops);
  // การ์ดชุดเก่าต้องไม่ถูกนับเป็นปุ่มจริง (ใช้ data-key หาปุ่มตอนคืนโฟกัส)
  for (const el of old.querySelectorAll("[data-key]")) el.removeAttribute("data-key");
  old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, easing: "ease-in-out", fill: "forwards" });
  setTimeout(() => old.remove(), 240);
}

function slidePanel({ panel, rect, panelScroll }) {
  ghost?.remove();
  const el = ghost = panel;
  el.classList.remove("anim-in");
  el.inert = true;
  el.setAttribute("aria-hidden", "true");
  Object.assign(el.style, {
    position: "fixed", inset: "auto", left: rect.left + "px", top: rect.top + "px",
    width: rect.width + "px", height: rect.height + "px", margin: "0", zIndex: "30", pointerEvents: "none",
  });
  document.body.append(el);
  const inner = el.querySelector(".d-scroll");
  if (inner) inner.scrollTop = panelScroll;
  // จอเล็กแผงเต็มจอ: เลื่อนออกทั้งแผ่น · จอใหญ่: เลื่อนไปทางขวาเล็กน้อยพร้อมจางออก
  const full = rect.width >= window.innerWidth - 1;
  el.animate(full
    ? [{ transform: "none" }, { transform: "translateX(100%)" }]
    : [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(36px)" }],
  { duration: full ? 240 : 200, easing: full ? "cubic-bezier(0.4, 0, 0.6, 1)" : "ease-out", fill: "forwards" });
  setTimeout(() => { el.remove(); if (ghost === el) ghost = null; }, full ? 260 : 220);
}
