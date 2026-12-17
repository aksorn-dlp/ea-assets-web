// ซูมและเลื่อนภาพแบบอิสระในหน้าต่างดูภาพใหญ่ (ใช้กับ image-viewer.js)
// ลูกกลิ้งเมาส์ / ทัชแพด (เลื่อนสองนิ้วหรือถ่างนิ้ว) = ซูมเข้าออกตรงจุดที่ชี้ · ลากภาพ = เลื่อน
// ดับเบิลคลิก = สลับพอดีจอ ↔ 100% ตรงจุดที่คลิก · คีย์บอร์ด: + − 0 (พอดีจอ) 1 (100%) ลูกศร (เลื่อน)
// ค่าซูมเก็บไว้ในไฟล์นี้ ไม่ผ่าน state ของเว็บ (ซูมลื่น ๆ ไม่ต้องวาดทั้งหน้าใหม่) · หน้าวาดใหม่เมื่อไรก็ใส่ค่าเดิมกลับ

export const MIN_SCALE = 0.05;
export const MAX_SCALE = 10;

const v = { key: "", scale: 1, x: 0, y: 0, fit: true, nw: 0, nh: 0 };
let refs = null; // { stage, img, onChange }
const pointers = new Map();
let pinch = null;

const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
export const currentScale = () => v.scale;

// ขนาดกรอบภาพ: ใช้ clientWidth/Height ไม่ใช้ getBoundingClientRect เพราะตอนเปิดหน้าต่างมีภาพเคลื่อนไหวย่อ/ขยาย ค่าจะเพี้ยน
const box = () => ({ width: refs.stage.clientWidth, height: refs.stage.clientHeight });

function fitScale() {
  const r = box();
  if (!v.nw || !r.width) return 1;
  return Math.min((r.width - 24) / v.nw, (r.height - 24) / v.nh, 1); // ภาพเล็กไม่ขยายเกิน 100% ตอนพอดีจอ
}

function apply() {
  if (!refs) return;
  refs.img.style.transform = `translate(${v.x}px, ${v.y}px) scale(${v.scale})`;
  refs.stage.classList.toggle("can-pan", !v.fit);
  refs.onChange?.(v.scale);
}

// ซูมไปที่ค่า s โดยให้จุด (cx, cy) บนจอ (พิกัดใน stage) อยู่ที่เดิม
export function zoomTo(s, cx, cy) {
  if (!refs || !v.nw) return;
  const r = box();
  if (cx === undefined) { cx = r.width / 2; cy = r.height / 2; }
  const ns = clamp(s, MIN_SCALE, MAX_SCALE);
  v.x = cx - (cx - v.x) * (ns / v.scale);
  v.y = cy - (cy - v.y) * (ns / v.scale);
  v.scale = ns;
  v.fit = false;
  apply();
}

export function fit() {
  if (!refs || !v.nw) return;
  const r = box();
  v.scale = fitScale();
  v.x = (r.width - v.nw * v.scale) / 2;
  v.y = (r.height - v.nh * v.scale) / 2;
  v.fit = true;
  apply();
}

export const zoomBy = (factor) => zoomTo(v.scale * factor);
export const actualSize = () => zoomTo(1);

function local(e) {
  const r = refs.stage.getBoundingClientRect();
  return [e.clientX - r.left, e.clientY - r.top];
}

function onWheel(e) {
  e.preventDefault();
  const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1; // เมาส์บางรุ่นส่งเป็นบรรทัด/หน้า
  const k = e.ctrlKey ? 0.01 : 0.0018; // ถ่างนิ้วบนทัชแพด (ctrlKey) ส่งค่าเล็ก จึงคูณมากกว่า
  zoomTo(v.scale * Math.exp(-e.deltaY * unit * k), ...local(e));
}

function onPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return;
  refs.stage.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, local(e));
  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), s: v.scale };
  }
}

function onPointerMove(e) {
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId);
  const now = local(e);
  pointers.set(e.pointerId, now);
  if (pointers.size === 2 && pinch) {
    // ถ่างสองนิ้วบนจอสัมผัส
    const [a, b] = [...pointers.values()];
    zoomTo(pinch.s * Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch.d, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    return;
  }
  v.x += now[0] - prev[0];
  v.y += now[1] - prev[1];
  v.fit = false;
  apply();
}

function onPointerUp(e) {
  pointers.delete(e.pointerId);
  if (pointers.size < 2) pinch = null;
}

function onDblClick(e) {
  if (v.fit || v.scale < 1) zoomTo(1, ...local(e)); else fit();
}

function onKey(e) {
  if (e.target.closest("input, button") && !["+", "=", "-", "0"].includes(e.key)) return;
  const step = 60;
  const map = {
    "+": () => zoomBy(1.25), "=": () => zoomBy(1.25), "-": () => zoomBy(0.8), "0": fit, "1": actualSize,
    ArrowLeft: () => { v.x += step; v.fit = false; apply(); }, ArrowRight: () => { v.x -= step; v.fit = false; apply(); },
    ArrowUp: () => { v.y += step; v.fit = false; apply(); }, ArrowDown: () => { v.y -= step; v.fit = false; apply(); },
  };
  if (!map[e.key]) return;
  e.preventDefault();
  map[e.key]();
}

const onResize = () => { if (refs && v.fit) fit(); };
window.addEventListener("resize", onResize);

// ผูกกับ stage และภาพที่เพิ่งวาด · key = ภาพไหน (เปลี่ยนภาพ = เริ่มที่พอดีจอใหม่)
export function attach({ key, stage, img, dialog, onChange }) {
  refs = { stage, img, onChange };
  stage.addEventListener("wheel", onWheel, { passive: false });
  stage.addEventListener("pointerdown", onPointerDown);
  stage.addEventListener("pointermove", onPointerMove);
  stage.addEventListener("pointerup", onPointerUp);
  stage.addEventListener("pointercancel", onPointerUp);
  stage.addEventListener("dblclick", onDblClick);
  dialog.addEventListener("keydown", onKey);
  const ready = () => {
    if (!img.isConnected) return;
    const first = v.key !== key;
    v.nw = img.naturalWidth; v.nh = img.naturalHeight;
    if (first) { v.key = key; fit(); } else if (v.fit) fit(); else apply();
  };
  if (img.complete && img.naturalWidth) requestAnimationFrame(ready); else img.addEventListener("load", ready, { once: true });
}

export function detach() { refs = null; pointers.clear(); pinch = null; v.key = ""; }
