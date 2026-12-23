// ข้อมูลที่โหลดมา (catalog, ข้อความ) และค่าที่ผู้ใช้เลือก
// หน้าเว็บอ่านจาก store แล้ววาดใหม่ทุกครั้งที่ store เปลี่ยน

import { USE_SAMPLE } from "./config.js";
import { isConnected, readJson, whoAmI, syncSavedImages, includesCommit } from "./github.js";
import { GRADES_DEFAULT, catMatches } from "./categories.js";

const PREF_KEY = "ea-assets-prefs";
const listeners = new Set();

export const state = {
  ready: false,
  error: "",
  catalog: null,
  text: {},
  tags: { groups: [], aliases: {}, admins: [] },
  standard: { slots: [] },
  grades: GRADES_DEFAULT,
  isAdmin: false, // ชื่อบัญชีอยู่ใน admins ของ tags.json
  login: "",      // ชื่อบัญชี GitHub ที่เชื่อมต่ออยู่
  loginError: "", // ข้อความ (หรือคีย์ใน ui-text) ที่บอกว่าล็อกอินด้วย GitHub ไม่สำเร็จเพราะอะไร
  needsKey: false, // ยังไม่มีกุญแจในเครื่อง ต้องไปหน้าเชื่อมต่อ
  loading: false,
  route: { view: "home", params: {} },
  prefs: { side: true, theme: "", size: "m", cap: true, grade: "all", sort: "new", layout: "grid" },
  ui: { menu: "", syncing: false, copied: "", toast: null, confirm: null, infoOpen: false, genOpen: false, viewer: null },
};

// ---------- ประกาศให้โปรแกรมอ่านหน้าจอ ----------
// ใช้ <div id="live"> ใน index.html ที่อยู่นอกส่วนที่วาดใหม่ทุกครั้ง (กล่องที่สร้างใหม่พร้อมข้อความ โปรแกรมอ่านหน้าจอมักไม่อ่าน)
export function announce(text) {
  const el = document.getElementById("live");
  if (!el) return;
  el.textContent = "";
  setTimeout(() => { el.textContent = text; }, 60); // ล้างก่อนแล้วค่อยใส่ ข้อความเดิมซ้ำก็ยังถูกอ่าน
}

// ---------- toast (แถบแจ้งผลด้านล่าง) ----------
// มีปุ่ม "เลิกทำ" = แสดง 10 วินาที · ชี้เมาส์หรือโฟกัสที่แถบ = หยุดนับเวลา (คนใช้คีย์บอร์ดจะกดเลิกทำทัน)
let toastTimer;
let toastMs = 0;
export function toast(text, { undo, ms = 4000 } = {}) {
  clearTimeout(toastTimer);
  state.ui.toast = { text, undo };
  announce(text);
  emit();
  toastMs = undo ? 10000 : ms;
  toastTimer = setTimeout(() => { state.ui.toast = null; emit(); }, toastMs);
}
export function pauseToast() { clearTimeout(toastTimer); }
export function resumeToast() {
  if (!state.ui.toast || state.ui.saving) return;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { state.ui.toast = null; emit(); }, Math.min(toastMs, 4000));
}
export function closeToast() {
  clearTimeout(toastTimer);
  state.ui.toast = null;
  emit();
}

// ---------- งานที่บันทึกเข้าคลัง: แสดง "กำลังบันทึก…" ระหว่างรอ แล้วบอกผลหรือบอกว่าผิดตรงไหน ----------
export async function saving(fn, doneText, opts) {
  if (state.ui.saving) return false;
  state.ui.saving = true;
  toast(t("save.busy"), { ms: 120000 });
  try {
    await fn();
    toast(doneText, opts);
    return true;
  } catch (e) {
    // ข้อความจาก GitHubError เป็นภาษาไทยที่บอกวิธีแก้อยู่แล้ว · ข้อผิดพลาดอื่น (ไม่คาดคิด) ใช้ข้อความกลาง ไม่โชว์ภาษาอังกฤษ
    const reason = e?.name === "GitHubError" || e?.kind ? e.message : t("save.failOther");
    if (!e?.kind) console.error(e);
    toast(t("save.fail") + " " + reason, { ms: 12000 });
    return false;
  } finally {
    state.ui.saving = false;
    emit();
  }
}

// ---------- คัดลอก: ปุ่มเปลี่ยนเป็น "คัดลอกแล้ว" 2 วินาที ----------
let copyTimer;

// วิธีสำรองสำหรับเบราว์เซอร์ที่ปิด Clipboard API
function legacyCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.setAttribute("readonly", "");
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.append(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand("copy"); } catch { ok = false; }
  ta.remove();
  return ok;
}

// selectKey: data-select ของข้อความที่จะเลือกไว้ให้ ถ้าคัดลอกเองไม่ได้
export async function copyText(key, text, selectKey) {
  let ok = false;
  try { await navigator.clipboard.writeText(text); ok = true; } catch { ok = legacyCopy(text); }
  if (!ok) {
    // เบราว์เซอร์ไม่อนุญาต: เลือกข้อความไว้ให้กด Ctrl + C เอง (เลือกหลังวาดหน้าใหม่ ไม่อย่างนั้นการเลือกจะหาย)
    toast(t("copy.manual"));
    const el = selectKey && document.querySelector(`[data-select="${CSS.escape(selectKey)}"]`);
    if (el) {
      const range = document.createRange();
      range.selectNodeContents(el);
      getSelection().removeAllRanges();
      getSelection().addRange(range);
    }
    return;
  }
  clearTimeout(copyTimer);
  announce(t("copy.announce", { text }));
  state.ui.copied = key;
  emit();
  copyTimer = setTimeout(() => { state.ui.copied = ""; emit(); }, 2000);
}

// ---------- ถังขยะ (ขั้นที่ 2 ทำในหน่วยความจำเท่านั้น ขั้นที่ 3 จะย้ายไฟล์บน GitHub จริง) ----------
export function moveToTrash(code) {
  const cat = state.catalog;
  const i = cat.assets.findIndex((a) => a.code === code);
  if (i < 0) return;
  const [a] = cat.assets.splice(i, 1);
  cat.trash = [{ ...a, trashPath: "_trash/" + a.path, deletedAt: new Date().toISOString(), deletedBy: state.login || t("trash.you"), _asset: a }, ...(cat.trash || [])];
  delete cat.codes?.[code];
  emit();
}
export function restoreFromTrash(code) {
  const cat = state.catalog;
  const i = (cat.trash || []).findIndex((x) => x.code === code);
  if (i < 0) return;
  const [x] = cat.trash.splice(i, 1);
  // ไฟล์ในถังขยะจากข้อมูลตัวอย่างมีข้อมูลไม่ครบ เติมค่าเริ่มต้นให้ก่อนกลับเข้าคลัง
  const a = x._asset || {
    tags: [], grades: [], usage: null, role: null, format: (x.path.split(".").pop() || "").toUpperCase(),
    ...x, file: x.path.split("/").pop(), id: x.path, updatedAt: new Date().toISOString(),
    deletedAt: undefined, deletedBy: undefined, trashPath: undefined,
  };
  cat.assets.push(a);
  if (cat.codes) cat.codes[code] = a.path;
  emit();
}
export function purgeFromTrash(code) {
  const cat = state.catalog;
  cat.trash = (cat.trash || []).filter((x) => x.code !== code);
  emit();
}

// ---------- ค่าที่จำไว้ในเครื่อง ----------
function loadPrefs() {
  try {
    const saved = JSON.parse(localStorage.getItem(PREF_KEY) || "{}");
    Object.assign(state.prefs, saved);
  } catch { /* ใช้ค่าเริ่มต้น */ }
}
function savePrefs() {
  try { localStorage.setItem(PREF_KEY, JSON.stringify(state.prefs)); } catch { /* เบราว์เซอร์ไม่ให้เก็บ */ }
}

export function setPref(key, value) {
  state.prefs[key] = value;
  savePrefs();
  emit();
}

export function setUi(patch) {
  Object.assign(state.ui, patch);
  emit();
}

export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function emit() {
  for (const fn of listeners) fn(state);
}

// ---------- ที่อยู่หน้า (#/library?cat=audio/sfx&q=...) ----------
export function parseHash(hash = location.hash) {
  const raw = hash.replace(/^#\/?/, "");
  const [path, query = ""] = raw.split("?");
  const params = Object.fromEntries(new URLSearchParams(query));
  return { view: path || "home", params };
}

export function buildHash(view, params = {}) {
  const clean = Object.fromEntries(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined && v !== null && v !== "all"));
  const qs = new URLSearchParams(clean).toString();
  return "#/" + view + (qs ? "?" + qs : "");
}

// replace = แก้ที่อยู่โดยไม่เพิ่มประวัติ (ใช้ตอนพิมพ์ค้นหา)
export function navigate(view, params = {}, { replace = false } = {}) {
  const next = buildHash(view, params);
  if (next === location.hash) return;
  if (replace) {
    history.replaceState(null, "", next);
    state.route = parseHash(next);
    emit();
  } else {
    location.hash = next;
  }
}

// ---------- เมนูซ้าย ----------
// จอแคบ (มือถือ): เมนูซ้ายย่อเหลือไอคอนเสมอ หมวดย่อยไปอยู่เหนือการ์ดแทน
const narrow = window.matchMedia("(max-width: 760px)");
narrow.addEventListener("change", () => emit());
export const sideOpen = () => state.prefs.side && !narrow.matches;

// ---------- โหมดสว่าง/มืด ----------
// ค่าเริ่มต้นตามเครื่อง กดสลับแล้วจำไว้ใน localStorage
const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
export const isDark = () => (state.prefs.theme ? state.prefs.theme === "dark" : darkQuery.matches);

export function applyTheme() {
  if (state.prefs.theme) document.documentElement.dataset.theme = state.prefs.theme;
  else delete document.documentElement.dataset.theme;
}

// สลับโหมดแบบค่อย ๆ จาง (View Transitions: เบราว์เซอร์จับภาพก่อน-หลัง แล้วจางข้ามกันทั้งหน้าพร้อมกัน)
// ผู้ใช้ที่ตั้ง "ลดการเคลื่อนไหว" หรือเบราว์เซอร์ที่ไม่รองรับ จะเปลี่ยนทันที
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
export function toggleTheme() {
  const swap = () => {
    setPref("theme", isDark() ? "light" : "dark");
    applyTheme();
  };
  if (document.startViewTransition && !reducedMotion.matches) {
    document.documentElement.classList.add("theme-switching");
    const vt = document.startViewTransition(swap);
    vt.finished.finally(() => document.documentElement.classList.remove("theme-switching"));
  } else {
    swap();
  }
}
darkQuery.addEventListener("change", () => emit());

// ชื่อช่องของมาตรฐานจาก standard.json (ไม่มีให้ใช้ชื่อในไฟล์ข้อความ)
export const roleName = (id) => state.standard.slots.find((s) => s.id === id)?.name ?? t("role." + id);

// ตัวละคร: รายชื่อกลางอยู่ใน tags.json → characters (ผู้ดูแลเพิ่มได้ที่ จัดการคลัง › ตัวละคร)
// 1 ไฟล์มีได้หลายตัวละคร: ใช้ช่อง characters (array) ถ้าไฟล์เก่ามีแค่ character (ชื่อเดียว) ก็ยังนับ
export const characterList = () => state.tags?.characters || [];
export const charsOf = (a) => (Array.isArray(a.characters) && a.characters.length ? a.characters : a.character ? [a.character] : []);

// ชื่อคนอัป: ใช้ชื่อเล่นที่ผู้ดูแลตั้งไว้ใน tags.json → members ถ้าไม่มีใช้ชื่อบัญชี GitHub
export const memberName = (login) => (login ? state.tags?.members?.[login] || login : "—");

// รายชื่อคนที่เคยอัปโหลด พร้อมจำนวนไฟล์ (นับตามระดับชั้นที่เลือก) เรียงตามชื่อที่แสดง
export function uploaders() {
  const n = new Map();
  for (const a of assets()) if (a.uploadedBy && gradeOk(a)) n.set(a.uploadedBy, (n.get(a.uploadedBy) || 0) + 1);
  return [...n.entries()].sort((x, y) => memberName(x[0]).localeCompare(memberName(y[0]), "th"));
}

// ---------- ข้อความ ----------
export function t(key, vars) {
  let s = state.text[key] ?? key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll("{" + k + "}", String(v));
  return s;
}

// ---------- โหลดข้อมูล ----------
export async function load() {
  loadPrefs();
  applyTheme();
  try {
    state.text = await fetch("data/ui-text.json").then((r) => r.json());
  } catch (e) {
    state.error = String(e?.message || e);
    return emit();
  }
  await loadData();
}

// โหลดรายการจากคลัง (เรียกใหม่ได้ตอนกด ซิงก์ หรือหลังเชื่อมต่อ)
export async function loadData() {
  state.loading = true;
  try {
    if (USE_SAMPLE) {
      const [catalog, tags, standard] = await Promise.all(
        ["data/sample-catalog.json", "data/sample-tags.json", "data/sample-standard.json"].map((u) => fetch(u).then((r) => r.json())));
      shiftSampleDates(catalog);
      Object.assign(state, { catalog, tags, standard, isAdmin: true, login: "pichowaporn-aksorn" });
    } else if (!isConnected()) {
      state.needsKey = true;
    } else {
      // อ่าน catalog.json ไฟล์เดียวก็รู้ทุกอย่าง + ไฟล์ตั้งค่าที่ผู้ดูแลแก้ได้
      const [catalog, tags, standard, grades, user] = await Promise.all([
        readJson("catalog.json"),
        readJson("tags.json").catch(() => ({ groups: [], aliases: {}, admins: [] })),
        readJson("standard.json").catch(() => ({ slots: [] })),
        readJson("grades.json").catch(() => null),
        whoAmI().catch(() => null),
      ]);
      state.needsKey = false;
      // เพิ่งแก้คลังไป แต่ catalog.json ยังไม่รวมการแก้นั้น: ใช้รายการในหน้าเว็บต่อ ไม่ให้ไฟล์ที่เพิ่งแก้เด้งกลับ
      if (!state.catalog || await isCurrent(catalog)) {
        state.catalog = catalog;
        syncSavedImages(catalog.assets);
      }
      state.tags = tags;
      state.standard = standard;
      if (grades?.grades?.length) state.grades = grades.grades;
      state.login = user?.login || "";
      state.isAdmin = !!state.login && (tags.admins || []).map((x) => x.toLowerCase()).includes(state.login.toLowerCase());
    }
    state.error = "";
    state.ready = true;
  } catch (e) {
    if (e.kind === "unauthorized") { state.needsKey = true; state.ready = true; }
    else if (state.catalog) toast(e.message || String(e));
    else state.error = e.message || String(e);
  }
  state.loading = false;
  emit();
}

// หลังส่งไฟล์หรือแก้ข้อมูล: รอ GitHub Action สร้าง catalog.json ใหม่ (เช็กทุก 15 วินาที นานสุด 3 นาที)
// sha = commit ที่เพิ่งส่ง · catalog ที่สร้างก่อน commit นี้ยังไม่ใช้ (แก้หลายอย่างติดกัน หน้าเว็บจะไม่เด้งกลับไปของเก่า)
const WAIT_MS = 180000;
let pollTimer;
let pending = null; // { sha, at, before }

async function isCurrent(fresh) {
  const p = pending;
  if (!p || Date.now() - p.at > WAIT_MS) return true;
  if (!fresh.builtFrom) return fresh.generatedAt !== p.before; // catalog รุ่นเก่าที่ยังไม่บอกว่าสร้างจาก commit ไหน
  const ok = await includesCommit(fresh.builtFrom, p.sha).catch(() => false);
  if (pending !== p) return false; // ระหว่างตรวจมีการแก้ใหม่อีก
  if (ok) pending = null;
  return ok;
}

export function waitForCatalog(sha) {
  if (USE_SAMPLE) return;
  clearTimeout(pollTimer);
  const mine = pending = { sha, at: Date.now(), before: state.catalog?.generatedAt };
  const started = Date.now();
  const tick = async () => {
    try {
      const fresh = await readJson("catalog.json");
      const current = await isCurrent(fresh);
      if (pending && pending !== mine) return; // มีการแก้ใหม่กว่า รอบของการแก้นั้นดูแลต่อ
      if (current) {
        state.catalog = fresh;
        syncSavedImages(fresh.assets);
        emit();
        return;
      }
    } catch { /* ลองใหม่รอบหน้า */ }
    if (Date.now() - started < WAIT_MS) pollTimer = setTimeout(tick, 15000);
  };
  pollTimer = setTimeout(tick, 15000);
}

// ข้อมูลตัวอย่าง: เลื่อนวันที่ให้ไฟล์ล่าสุดเป็น "วันนี้" เสมอ ป้าย "ใหม่" จะได้ขึ้นเหมือนแบบ
function shiftSampleDates(cat) {
  const latest = cat.assets.reduce((m, a) => (a.updatedAt > m ? a.updatedAt : m), "");
  const diff = startOfDay(new Date()) - startOfDay(new Date(latest));
  const shift = (iso) => (iso ? new Date(new Date(iso).getTime() + diff).toISOString() : iso);
  for (const a of cat.assets) a.updatedAt = shift(a.updatedAt);
  for (const r of cat.requests || []) r.at = shift(r.at);
  for (const x of cat.trash || []) x.deletedAt = shift(x.deletedAt);
  for (const x of cat.newTags || []) x.at = shift(x.at);
}

// ---------- เพิ่มไฟล์ (ขั้นที่ 2 เพิ่มในหน่วยความจำ ขั้นที่ 3 จะส่งขึ้น GitHub จริง) ----------
export function nextCodeFor(prefix) {
  const cat = state.catalog;
  const fromCatalog = cat?.nextCode?.[prefix] ?? 1;
  // กันรหัสชน: ถ้ามีรหัสที่สูงกว่าอยู่แล้วในรายการ ให้ใช้เลขถัดไปจากนั้น
  const used = [...(cat?.assets ?? []), ...(cat?.trash ?? [])]
    .filter((a) => a.code.startsWith(prefix + " "))
    .map((a) => Number(a.code.split(" ")[1]))
    .filter(Number.isFinite);
  const n = Math.max(fromCatalog, ...used.map((x) => x + 1));
  return prefix + " " + String(n).padStart(3, "0");
}

export function addAssetLocal(asset) {
  const cat = state.catalog;
  cat.assets.unshift(asset);
  const [prefix, num] = asset.code.split(" ");
  cat.nextCode = { ...cat.nextCode, [prefix]: Number(num) + 1 };
  if (cat.codes) cat.codes[asset.code] = asset.path;
  emit();
}

// ลิงก์ที่ผู้ใช้วาง: เติม https:// ให้ถ้าไม่ได้ใส่ · ไม่ใช่ลิงก์เว็บ = ""
export function webLink(raw) {
  const s = (raw || "").trim();
  if (!s) return "";
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(s) ? s : "https://" + s);
    return /^https?:$/.test(u.protocol) && u.hostname.includes(".") ? u.href : "";
  } catch { return ""; }
}

// ---------- ข้อมูลที่คำนวณจาก catalog ----------
export const assets = () => state.catalog?.assets ?? [];
export const requests = () => (state.catalog?.requests ?? []).filter((r) => r.status !== "done");
export const trashItems = () => state.catalog?.trash ?? [];
export const newTags = () => state.catalog?.newTags ?? [];

// ของที่ติด "ทุกระดับ" (grades ว่าง) ขึ้นเสมอ
export function gradeOk(a) {
  const g = state.prefs.grade;
  return g === "all" || !a.grades?.length || a.grades.includes(g);
}

export const countIn = (cat) => assets().filter((a) => gradeOk(a) && catMatches(a, cat)).length;

function startOfDay(d) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
export function daysAgo(iso) {
  if (!iso) return Infinity;
  return Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86400000);
}
// เรียงใหม่ไปเก่า: เทียบเป็นเวลาจริง (วันที่ในคลังเป็นเวลาไทย +07:00 ส่วนไฟล์ที่เพิ่งอัปเป็น UTC เทียบเป็นข้อความไม่ได้)
export const byNewest = (x, y) => (Date.parse(y.updatedAt) || 0) - (Date.parse(x.updatedAt) || 0);
export const isNew = (a) => daysAgo(a.updatedAt) === 0;

export function whenText(iso) {
  const d = daysAgo(iso);
  if (!Number.isFinite(d)) return ""; // ไม่มีวันที่ หรือวันที่อ่านไม่ออก: ไม่แสดง (กัน "Infinity วันก่อน")
  if (d <= 0) return t("date.today");
  if (d === 1) return t("date.yesterday");
  if (d === 7) return t("date.week");
  return t("date.days", { n: d });
}

export function sizeText(bytes) {
  if (bytes === null || bytes === undefined) return "";
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + " KB";
  return (bytes / 1048576).toFixed(1).replace(/\.0$/, "") + " MB";
}

export function durationText(sec) {
  if (sec === null || sec === undefined) return "";
  const s = Math.round(sec);
  return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
}
