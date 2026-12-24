// งานของผู้ดูแล: ตรวจแท็กใหม่ และของมาตรฐาน (role)
// ขั้นที่ 2 แก้ในหน่วยความจำเท่านั้น ขั้นที่ 3 แต่ละการกดจะเป็น 1 commit ที่แก้ tags.json / standard.json และ meta ของไฟล์ที่เกี่ยวข้อง

import { state, emit, assets, trashItems } from "./store.js";

// ---------- แท็ก ----------
// ไฟล์ในคลัง และไฟล์ที่เพิ่งย้ายไปถังขยะ (กู้คืนแล้วต้องได้แท็กที่แก้แล้ว)
const withTrash = () => [...assets(), ...trashItems().map((x) => x._asset).filter(Boolean)];
const pending = () => state.catalog?.newTags ?? [];
const dropPending = (tag) => { state.catalog.newTags = pending().filter((x) => x.tag !== tag); };

// รับเข้ารายการ: เพิ่มแท็กเข้ากลุ่มใน tags.json
export function acceptTag(tag, groupId) {
  const g = state.tags.groups.find((x) => x.id === groupId);
  if (g && !g.tags.includes(tag)) g.tags.push(tag);
  state.tags.justAdded = [...(state.tags.justAdded || []), tag];
  dropPending(tag);
  emit();
}

// รวมกับแท็กเดิม: เปลี่ยนแท็กในทุกไฟล์ และจำไว้ใน aliases
export function mergeTag(tag, into) {
  for (const a of withTrash()) {
    if (!a.tags?.includes(tag)) continue;
    a.tags = [...new Set(a.tags.map((x) => (x === tag ? into : x)))];
  }
  state.tags.aliases = { ...state.tags.aliases, [tag]: into };
  dropPending(tag);
  emit();
}

// ไม่ใช้: ลบแท็กนั้นออกจากทุกไฟล์
export function dropTag(tag) {
  for (const a of withTrash()) if (a.tags?.includes(tag)) a.tags = a.tags.filter((x) => x !== tag);
  dropPending(tag);
  emit();
}

export const usedBy = (tag) => assets().filter((a) => a.tags?.includes(tag)).map((a) => a.code);

// ---------- ของมาตรฐาน ----------
export const slots = () => state.standard.slots;

// ย้าย role จากไฟล์เดิมไปไฟล์ใหม่ (1 role มีได้ไฟล์เดียว)
export function setSlotFile(slotId, code) {
  const slot = slots().find((s) => s.id === slotId);
  if (!slot) return;
  for (const a of assets()) if (a.role === slotId) a.role = null;
  const a = assets().find((x) => x.code === code);
  if (a) a.role = slotId;
  slot.code = code;
  if (state.catalog.roles) state.catalog.roles[slotId] = a?.path;
  emit();
}

export function editSlot(slotId, patch) {
  const slot = slots().find((s) => s.id === slotId);
  if (slot) Object.assign(slot, patch);
  emit();
}

// ลบแค่ช่อง ไฟล์ยังอยู่ในคลัง
export function deleteSlot(slotId) {
  state.standard.slots = slots().filter((s) => s.id !== slotId);
  for (const a of assets()) if (a.role === slotId) a.role = null;
  emit();
}

export const newSlotId = () => "custom-" + Date.now().toString(36);
export function addSlot({ id, name, when, sub }) {
  state.standard.slots.push({ id, name, when, sub, code: null });
  emit();
}
