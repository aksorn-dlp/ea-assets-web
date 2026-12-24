// การเขียนข้อมูลเข้าคลังบน GitHub (ทุกการกด = 1 commit) แล้วรอ catalog.json อัปเดต
// ใช้โดย: หน้าต่างเพิ่มไฟล์ · แก้คำอธิบาย · ถังขยะ · จัดการคลัง (แท็ก / ของมาตรฐาน)

import { state, emit, assets, trashItems, waitForCatalog, moveToTrash, restoreFromTrash, purgeFromTrash } from "./store.js";
import { commit, readJson, listDir } from "./github.js";
import { USE_SAMPLE } from "./config.js";
import * as local from "./admin.js";

const json = (obj) => JSON.stringify(obj, null, 2) + "\n";
const dirOf = (p) => p.split("/").slice(0, -1).join("/");
const nameOf = (p) => p.split("/").pop();
const isFolder = (a) => a.format === "FOLDER" || a.format === "FRAMES" || !/\.[a-z0-9]+$/i.test(a.file || "");
const stemOf = (a) => (isFolder(a) ? nameOf(a.path) : nameOf(a.path).replace(/\.[^.]+$/, ""));

// ไฟล์ meta อยู่ข้างไฟล์จริง (<ชื่อไฟล์ไม่มีนามสกุล>.meta.json)
export const metaPath = (a) => dirOf(a.path) + "/" + stemOf(a) + ".meta.json";

// อ่าน meta เดิม ถ้าไม่มี (ไฟล์ที่ส่งเข้าคลังโดยไม่มี meta) สร้างจากข้อมูลใน catalog
async function readMeta(a, path = metaPath(a)) {
  try { return await readJson(path); }
  catch (e) {
    if (e.kind !== "notfound") throw e;
    return { code: a.code, name: a.name, usage: a.usage, tags: a.tags || [], grades: a.grades || [], role: a.role || null };
  }
}

// รายการไฟล์ทั้งหมดของ 1 รหัส: ไฟล์จริง (หรือทุกไฟล์ในโฟลเดอร์) + ไฟล์แก้ไข
async function filesOf(a, root = "") {
  const base = root ? root + "/" + a.path : a.path;
  const files = [];
  if (isFolder(a)) {
    const walk = async (dir) => {
      for (const x of await listDir(dir)) {
        if (x.type === "dir") await walk(x.path); else files.push(x.path);
      }
    };
    await walk(base);
  } else files.push(base);
  if (a.sourceFile) files.push(dirOf(base) + "/" + a.sourceFile);
  return files;
}

// ---------- เพิ่มไฟล์ (วิธีที่ 2) ----------
// เลขถัดไปจากไฟล์ที่อยู่ในคลังจริงตอนนี้ (รวมถังขยะ) และเลขที่เคยใช้
// ไม่ใช้ catalog.json เพราะตามหลังการส่งไฟล์ราว 1 นาที อัปหลายไฟล์ติดกันจะได้รหัสซ้ำ
async function freeCode(prefix, { ref, paths }) {
  const used = await readJson("scripts/used-codes.json", ref).catch((e) => { if (e.kind === "notfound") return {}; throw e; });
  const re = new RegExp("(?:^|/)" + prefix.toLowerCase() + "-(\\d{3})(?=[-./]|$)");
  const nums = (await paths()).map((p) => Number(re.exec(p)?.[1] || 0));
  const n = nums.reduce((m, x) => Math.max(m, x), used[prefix] || 0) + 1;
  return prefix + " " + String(n).padStart(3, "0");
}

// build(code) → { asset, files: [{ path, base64 }], meta } · request: คำขอที่จะปิด (ถ้ามี) · คืน asset ที่ส่งเข้าคลังจริง
export async function uploadAsset({ name, prefix, build, request }) {
  let asset;
  const sha = await commit("เพิ่ม " + name, async (at) => {
    const made = build(await freeCode(prefix, at));
    asset = made.asset;
    const changes = [...made.files, { path: metaPath(asset), text: json(made.meta) }];
    if (request) {
      const req = await readJson("requests/" + request.id + ".json", at.ref).catch(() => null);
      if (req) changes.push({ path: "requests/" + request.id + ".json", text: json({ ...req, status: "done", doneBy: asset.code }) });
    }
    return changes;
  });
  waitForCatalog(sha);
  return asset;
}

// ---------- แก้คำอธิบาย (แก้ได้เฉพาะ name, usage, tags, characters, character, mood ห้ามแก้ code และ role) ----------
export async function saveDescription(a, patch) {
  const allowed = ["name", "usage", "tags", "characters", "character", "mood"];
  const clean = Object.fromEntries(Object.entries(patch).filter(([k]) => allowed.includes(k)));
  if (USE_SAMPLE) { Object.assign(a, clean); emit(); return; }
  const meta = await readMeta(a);
  const sha = await commit("แก้คำอธิบาย " + a.code + " " + (clean.name || a.name), [{ path: metaPath(a), text: json({ ...meta, ...clean }) }]);
  Object.assign(assets().find((x) => x.code === a.code) || a, clean);
  emit();
  waitForCatalog(sha);
}

// ---------- ถังขยะ: ย้ายไฟล์ ไฟล์ meta และไฟล์แก้ไขไปที่ _trash/<path เดิม> ใน commit เดียว ----------
export async function trashAsset(a, by) {
  if (USE_SAMPLE) return moveToTrash(a.code);
  const meta = await readMeta(a);
  const files = await filesOf(a);
  const changes = [];
  for (const f of files) changes.push({ path: "_trash/" + f, from: f }, { path: f, remove: true });
  changes.push({ path: "_trash/" + metaPath(a), text: json({ ...meta, deletedAt: new Date().toISOString(), deletedBy: by }) });
  changes.push({ path: metaPath(a), remove: true });
  const sha = await commit("ย้ายไปถังขยะ: " + a.code + " " + a.name, changes);
  moveToTrash(a.code);
  waitForCatalog(sha);
}

export async function restoreAsset(x) {
  if (USE_SAMPLE) return restoreFromTrash(x.code);
  const a = { ...x, path: x.path, file: nameOf(x.path) };
  const meta = await readMeta(a, "_trash/" + metaPath(a));
  delete meta.deletedAt;
  delete meta.deletedBy;
  const files = await filesOf(a, "_trash");
  const changes = [];
  for (const f of files) changes.push({ path: f.replace(/^_trash\//, ""), from: f }, { path: f, remove: true });
  changes.push({ path: metaPath(a), text: json(meta) }, { path: "_trash/" + metaPath(a), remove: true });
  const sha = await commit("กู้คืนจากถังขยะ: " + x.code + " " + x.name, changes);
  restoreFromTrash(x.code);
  waitForCatalog(sha);
}

// ลบถาวร (ผู้ดูแลยังกู้จากประวัติ git ได้) รหัสยังสงวนไว้ใน scripts/used-codes.json
export async function purgeAsset(x) {
  if (USE_SAMPLE) return purgeFromTrash(x.code);
  const a = { ...x, file: nameOf(x.path) };
  const files = await filesOf(a, "_trash");
  const changes = files.map((f) => ({ path: f, remove: true }));
  changes.push({ path: "_trash/" + metaPath(a), remove: true });
  const sha = await commit("ลบถาวร: " + x.code + " " + x.name, changes);
  purgeFromTrash(x.code);
  waitForCatalog(sha);
}

// ---------- จัดการคลัง › แท็ก ----------
async function rewriteTags(tag, fn, message, extra = []) {
  const affected = assets().filter((a) => a.tags?.includes(tag));
  const changes = [...extra];
  for (const a of affected) {
    const meta = await readMeta(a);
    changes.push({ path: metaPath(a), text: json({ ...meta, tags: fn(meta.tags || []) }) });
  }
  // ไฟล์ในถังขยะด้วย ไม่อย่างนั้นกู้คืนแล้วแท็กเก่าจะติดกลับมา (catalog ไม่บอกแท็กของไฟล์ในถังขยะ จึงอ่านจาก meta)
  await Promise.all(trashItems().map(async (x) => {
    const path = "_trash/" + metaPath(x);
    const meta = await readJson(path).catch((e) => { if (e.kind === "notfound") return null; throw e; });
    if (meta?.tags?.includes(tag)) changes.push({ path, text: json({ ...meta, tags: fn(meta.tags) }) });
  }));
  return commit(message, changes);
}

export async function acceptTag(tag, groupId) {
  if (!USE_SAMPLE) {
    const tags = await readJson("tags.json");
    const g = tags.groups.find((x) => x.id === groupId);
    if (g && !g.tags.includes(tag)) g.tags.push(tag);
    waitForCatalog(await commit("รับแท็กใหม่: " + tag + " เข้ากลุ่ม " + (g?.name || groupId), [{ path: "tags.json", text: json(tags) }]));
  }
  local.acceptTag(tag, groupId);
}

export async function mergeTag(tag, into) {
  if (!USE_SAMPLE) {
    const tags = await readJson("tags.json");
    tags.aliases = { ...(tags.aliases || {}), [tag]: into };
    const sha = await rewriteTags(tag, (list) => [...new Set(list.map((x) => (x === tag ? into : x)))], "รวมแท็ก " + tag + " เข้ากับ " + into, [{ path: "tags.json", text: json(tags) }]);
    state.tags.aliases = tags.aliases;
    waitForCatalog(sha);
  }
  local.mergeTag(tag, into);
}

export async function dropTag(tag) {
  if (!USE_SAMPLE) {
    waitForCatalog(await rewriteTags(tag, (list) => list.filter((x) => x !== tag), "ไม่ใช้แท็ก " + tag));
  }
  local.dropTag(tag);
}

// ---------- จัดการคลัง › ตัวละคร: รายชื่อกลางใน tags.json → characters ----------
// list = รายชื่อใหม่ทั้งชุด · message = ข้อความ commit
export async function saveCharacters(list, message) {
  const clean = [...new Set(list.map((n) => (n || "").trim()).filter(Boolean))];
  if (!USE_SAMPLE) {
    const tags = await readJson("tags.json");
    await commit(message, [{ path: "tags.json", text: json({ ...tags, characters: clean }) }]);
  }
  state.tags = { ...state.tags, characters: clean };
  emit();
}

// ---------- จัดการคลัง › สมาชิก: ชื่อเล่นที่แสดงแทนชื่อบัญชี GitHub (เก็บใน tags.json → members) ----------
// name ว่าง = ลบชื่อเล่น กลับไปแสดงชื่อบัญชี
export async function saveMemberName(login, name) {
  const clean = (name || "").trim().slice(0, 40);
  const apply = (tags) => {
    const members = { ...(tags.members || {}) };
    if (clean) members[login] = clean; else delete members[login];
    return { ...tags, members };
  };
  if (!USE_SAMPLE) {
    const tags = apply(await readJson("tags.json"));
    await commit((clean ? "ตั้งชื่อเล่น " + login + " เป็น " + clean : "ลบชื่อเล่น " + login), [{ path: "tags.json", text: json(tags) }]);
  }
  state.tags = apply(state.tags);
  emit();
}

// ---------- จัดการคลัง › ของมาตรฐาน: แก้ standard.json และย้ายค่า role ใน meta ใน commit เดียว ----------
async function saveStandard(message, mutate, roleMoves = []) {
  if (USE_SAMPLE) return;
  // เริ่มจากรายการว่างได้เฉพาะตอนที่ยังไม่มีไฟล์จริง ๆ · อ่านไม่ได้เพราะเหตุอื่นต้องหยุด ไม่อย่างนั้นช่องเดิมจะถูกเขียนทับหมด
  const standard = await readJson("standard.json").catch((e) => { if (e.kind === "notfound") return { slots: [] }; throw e; });
  mutate(standard);
  const changes = [{ path: "standard.json", text: json(standard) }];
  for (const { asset, role } of roleMoves) {
    const meta = await readMeta(asset);
    changes.push({ path: metaPath(asset), text: json({ ...meta, role }) });
  }
  waitForCatalog(await commit(message, changes));
}

export async function setSlotFile(slotId, code) {
  const slot = state.standard.slots.find((s) => s.id === slotId);
  const next = assets().find((a) => a.code === code);
  const moves = assets().filter((a) => a.role === slotId && a.code !== code).map((asset) => ({ asset, role: null }));
  if (next) moves.push({ asset: next, role: slotId });
  await saveStandard("ตั้ง " + code + " เป็นของมาตรฐาน: " + (slot?.name || slotId), (std) => {
    const s = std.slots.find((x) => x.id === slotId);
    if (s) s.code = code;
  }, moves);
  local.setSlotFile(slotId, code);
}

export async function editSlot(slotId, patch) {
  await saveStandard("แก้ช่องของมาตรฐาน: " + (patch.name || slotId), (std) => {
    const s = std.slots.find((x) => x.id === slotId);
    if (s) Object.assign(s, { name: patch.name ?? s.name, when: patch.when ?? s.when });
  });
  local.editSlot(slotId, patch);
}

export async function deleteSlot(slotId) {
  const slot = state.standard.slots.find((s) => s.id === slotId);
  const moves = assets().filter((a) => a.role === slotId).map((asset) => ({ asset, role: null }));
  await saveStandard("ลบช่องของมาตรฐาน: " + (slot?.name || slotId), (std) => {
    std.slots = std.slots.filter((x) => x.id !== slotId);
  }, moves);
  local.deleteSlot(slotId);
}

export async function addSlot(def) {
  const id = local.newSlotId();
  await saveStandard("เพิ่มช่องของมาตรฐาน: " + def.name, (std) => {
    std.slots.push({ id, name: def.name, when: def.when, sub: def.sub, code: null });
  });
  local.addSlot({ id, ...def }); // บันทึกสำเร็จแล้วค่อยแสดงในหน้าเว็บ
  return id;
}

export const trashList = trashItems;
