// คุยกับ GitHub ทั้งหมดอยู่ในไฟล์นี้ไฟล์เดียว (GitHub REST API จากเบราว์เซอร์โดยตรง ไม่มีเซิร์ฟเวอร์ของเราเอง)
// กุญแจ (token) เก็บในเบราว์เซอร์ของผู้ใช้เท่านั้น: ติ๊ก "จำ" = localStorage ไม่ติ๊ก = sessionStorage
// ห้ามส่งกุญแจไปที่ไหนนอกจาก api.github.com

import { OWNER, REPO, BRANCH, USE_SAMPLE } from "./config.js";
import { appAccessToken, hasAppSession, clearSession } from "./auth.js";

const API = "https://api.github.com";
const TOKEN_KEY = "ea-gh-token";
const EXPIRY_KEY = "ea-gh-token-expiry";
const SNOOZE_KEY = "ea-key-warn-snooze";

const safe = (fn, fallback = null) => { try { return fn(); } catch { return fallback; } };

// ---------- กุญแจ ----------
export function getToken() {
  return safe(() => localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || "", "");
}
export function saveToken(token, remember) {
  safe(() => { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); });
  safe(() => (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, token));
}
// ปุ่ม "ออกจากระบบ" ลบกุญแจและบัตรผ่านล็อกอินออกจากเครื่อง
export function clearToken() {
  safe(() => { localStorage.removeItem(TOKEN_KEY); sessionStorage.removeItem(TOKEN_KEY); localStorage.removeItem(EXPIRY_KEY); });
  clearSession();
  clearSavedImages();
}
// มีทางเข้าคลังในเครื่องนี้ไหม: กุญแจที่วางไว้ หรือบัตรผ่านจากการล็อกอินด้วย GitHub
export const isConnected = () => !!getToken() || hasAppSession();
export const looksLikeToken = (s) => /^github_pat_[A-Za-z0-9_]{20,}$/.test((s || "").trim());

// วันหมดอายุ: อ่านจาก header github-authentication-token-expiration ที่ GitHub ส่งกลับมา
// (ถ้าเบราว์เซอร์อ่าน header นี้ไม่ได้ ใช้วันที่เชื่อมต่อ + 1 ปี ตามที่สอนให้ตั้งไว้)
export function keyExpiry() {
  if (hasAppSession()) return null; // ล็อกอินด้วย GitHub: บัตรผ่านต่ออายุให้เอง ไม่มีวันหมดอายุให้เตือน
  const saved = safe(() => localStorage.getItem(EXPIRY_KEY));
  if (saved) return new Date(saved);
  if (USE_SAMPLE) { const d = new Date(); d.setDate(d.getDate() + 5); return d; }
  return null;
}
function rememberExpiry(res) {
  const raw = res.headers.get("github-authentication-token-expiration");
  if (!raw) return false;
  const d = new Date(raw.replace(" ", "T").replace(" ", ""));
  if (!isNaN(d)) safe(() => localStorage.setItem(EXPIRY_KEY, d.toISOString()));
  return !isNaN(d);
}
export function snoozeKeyWarning() {
  safe(() => localStorage.setItem(SNOOZE_KEY, String(Date.now() + 24 * 3600 * 1000)));
}
export const keyWarningSnoozed = () => Number(safe(() => localStorage.getItem(SNOOZE_KEY), 0)) > Date.now();

// ---------- ข้อผิดพลาดที่บอกผู้ใช้ได้ชัด ----------
export class GitHubError extends Error {
  constructor(kind, message, status) { super(message); this.kind = kind; this.status = status; }
}

// เมื่อกุญแจหมดอายุ (401) ให้ app.js พาไปหน้าต่ออายุ
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

const LOGIN_EXPIRED = "การล็อกอินหมดอายุหรือถูกยกเลิก กดเข้าสู่ระบบด้วย GitHub อีกครั้ง";

const enc = (path) => path.split("/").map(encodeURIComponent).join("/");

async function request(path, opts = {}) {
  const { method = "GET", body, raw = false, token, quiet401 = false, retried = false } = opts;
  const viaLogin = token === undefined && hasAppSession();
  let tk = token;
  if (tk === undefined) {
    if (viaLogin) {
      try { tk = await appAccessToken(); }
      catch { throw new GitHubError("offline", "เชื่อมต่อ GitHub ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่"); }
      if (!tk) {
        if (!quiet401) onUnauthorized();
        throw new GitHubError("unauthorized", LOGIN_EXPIRED, 401);
      }
    } else tk = getToken();
  }
  let res;
  try {
    res = await fetch(API + path, {
      method,
      cache: "no-store",
      headers: {
        Authorization: "Bearer " + tk,
        Accept: raw ? "application/vnd.github.raw+json" : "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new GitHubError("offline", "เชื่อมต่อ GitHub ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่");
  }
  rememberExpiry(res);
  if (res.ok) return raw ? res : res.status === 204 ? null : res.json();

  if (res.status === 401) {
    // ล็อกอินด้วย GitHub: ลองต่ออายุบัตรผ่านแล้วทำซ้ำอีกครั้งก่อนยอมแพ้
    if (viaLogin && !retried) {
      const again = await appAccessToken({ force: true }).catch(() => "");
      if (again) return request(path, { ...opts, retried: true });
    }
    if (!quiet401) onUnauthorized();
    throw new GitHubError("unauthorized", viaLogin ? LOGIN_EXPIRED : "กุญแจใช้ไม่ได้แล้ว (หมดอายุหรือถูกยกเลิก) ต่ออายุกุญแจแล้วลองใหม่", 401);
  }
  if ((res.status === 403 || res.status === 429) && res.headers.get("x-ratelimit-remaining") === "0") {
    const reset = Number(res.headers.get("x-ratelimit-reset")) * 1000;
    const mins = Math.max(1, Math.ceil((reset - Date.now()) / 60000));
    throw new GitHubError("ratelimit", `ใช้ GitHub ครบโควตาชั่วโมงนี้แล้ว (5,000 ครั้ง) รออีกประมาณ ${mins} นาทีแล้วลองใหม่`, res.status);
  }
  let detail = "";
  try { detail = (await res.json()).message || ""; } catch { /* ไม่มีข้อความ */ }
  if (detail) console.warn("GitHub", res.status, detail); // ข้อความภาษาอังกฤษจาก GitHub เก็บไว้ดูตอนแก้ปัญหา ไม่โชว์ผู้ใช้
  if (res.status === 404) throw new GitHubError("notfound", "ไม่พบไฟล์นี้ในคลัง อาจถูกย้ายหรือลบไปแล้ว กดปุ่ม “ซิงก์แล้ว” ที่เมนูซ้าย แล้วลองใหม่", 404);
  if (res.status === 403) throw new GitHubError("forbidden", viaLogin ? "บัญชีนี้ไม่มีสิทธิ์ทำสิ่งนี้ ต้องมีสิทธิ์เขียนในทีม English Arena แจ้งผู้ดูแลคลังเพื่อตรวจสิทธิ์" : "กุญแจนี้ไม่มีสิทธิ์ทำสิ่งนี้ ตรวจว่าตั้ง Contents เป็น Read and write แล้ว", 403);
  if (res.status === 409 || res.status === 422) throw new GitHubError("conflict", "มีคนอื่นแก้คลังในเวลาเดียวกัน กดปุ่ม “ซิงก์แล้ว” ที่เมนูซ้าย แล้วลองใหม่", res.status);
  throw new GitHubError("other", `ทำรายการไม่สำเร็จ (รหัส ${res.status}) ลองใหม่อีกครั้ง ถ้ายังไม่ได้ ให้แจ้งผู้ดูแลคลังพร้อมรหัสนี้`, res.status);
}

// ---------- ทดสอบการเชื่อมต่อ (หน้าเชื่อมต่อ ขั้นที่ 3) ----------
// บอกชัด ๆ ว่าผิดตรงไหน: กุญแจผิด / ไม่มีสิทธิ์เข้าคลัง / ยังไม่ได้รับเชิญ
export async function testConnection(token) {
  if (USE_SAMPLE) {
    await new Promise((r) => setTimeout(r, 700));
    const exp = new Date(); exp.setFullYear(exp.getFullYear() + 1);
    return { ok: true, simulated: true, expiresAt: exp };
  }
  let repo;
  try {
    repo = await request(`/repos/${OWNER}/${REPO}`, { token, quiet401: true });
  } catch (e) {
    if (e.kind === "unauthorized") throw new GitHubError("unauthorized", "GitHub ไม่รับกุญแจนี้ ตรวจว่าคัดลอกมาครบ และยังไม่หมดอายุ");
    if (e.kind === "notfound") throw new GitHubError("norepo", `กุญแจนี้ไม่มีสิทธิ์เข้าคลัง ${REPO} ตรวจว่าตอนสร้างกุญแจเลือก Resource owner เป็น ${OWNER} และเลือกคลัง ${REPO} แล้ว ถ้าองค์กรต้องอนุมัติกุญแจ ให้ผู้ดูแลกดอนุมัติก่อน`);
    throw e;
  }
  if (!repo.permissions?.push) {
    throw new GitHubError("readonly", `กุญแจนี้อ่านคลังได้ แต่ส่งไฟล์เข้าคลังไม่ได้ ตั้ง Contents เป็น Read and write แล้วลองใหม่`);
  }
  const user = await request("/user", { token, quiet401: true }).catch(() => null);
  // เบราว์เซอร์อ่าน header วันหมดอายุไม่ได้ (GitHub ไม่เปิดให้อ่านข้ามเว็บ) จึงใช้วันที่เชื่อมต่อ + 1 ปี ตามที่สอนให้ตั้ง
  let expiresAt = null;
  if (!expiresAt) {
    expiresAt = new Date(); expiresAt.setFullYear(expiresAt.getFullYear() + 1);
    safe(() => localStorage.setItem(EXPIRY_KEY, expiresAt.toISOString()));
  }
  return { ok: true, login: user?.login || "", expiresAt, private: repo.private };
}

// ตรวจหลังล็อกอินด้วย GitHub: บัญชีนี้เข้าคลังได้และเขียนได้ไหม (ไม่ผ่าน = ไม่ได้อยู่ในทีม English Arena)
export async function testAppAccess(token) {
  let repo;
  try {
    repo = await request(`/repos/${OWNER}/${REPO}`, { token, quiet401: true });
  } catch (e) {
    if (["notfound", "forbidden", "unauthorized"].includes(e.kind)) {
      throw new GitHubError("norepo", "บัญชี GitHub นี้ยังเข้าคลัง English Arena ไม่ได้ ตรวจว่าตอบรับคำเชิญเข้าทีมแล้ว หรือแจ้งผู้ดูแลคลังให้เพิ่มสิทธิ์ แล้วลองใหม่");
    }
    throw e;
  }
  if (repo.permissions && !repo.permissions.push) {
    throw new GitHubError("readonly", "บัญชีนี้อ่านคลังได้ แต่ส่งไฟล์เข้าคลังไม่ได้ แจ้งผู้ดูแลคลังให้เพิ่มสิทธิ์เขียนในทีม English Arena");
  }
  const user = await request("/user", { token, quiet401: true }).catch(() => null);
  return { ok: true, login: user?.login || "" };
}

// ---------- อ่าน ----------
export const whoAmI = () => request("/user");

// ไฟล์ JSON ในคลัง (catalog.json, tags.json, standard.json, grades.json)
// ref: อ่านจาก commit ที่ระบุ (ไม่ใส่ = ล่าสุดของ branch)
export async function readJson(path, ref = BRANCH) {
  const res = await request(`/repos/${OWNER}/${REPO}/contents/${enc(path)}?ref=${ref}`, { raw: true });
  return JSON.parse(await res.text());
}

// ---------- รูปที่โหลดแล้ว เก็บไว้ในเบราว์เซอร์ (Cache API) เปิดเว็บครั้งหน้าไม่ต้องโหลดใหม่ ----------
// เก็บเฉพาะรูป · ใช้ sha256 จาก catalog เป็นรุ่นของไฟล์: ไฟล์เปลี่ยนเมื่อไหร่ก็โหลดใหม่ · ออกจากระบบ = ลบทิ้งทั้งหมด
const IMG_CACHE = "ea-images-v1";
const versions = new Map(); // path → sha256
const keyFor = (path) => `https://ea-assets.invalid/${enc(path)}?v=${versions.get(path)}`;
// ไม่ได้ติ๊ก "จำ" กุญแจ (เครื่องที่ใช้ร่วมกัน) = ไม่เก็บรูปลงเครื่อง
const mayKeep = () => hasAppSession() || !!safe(() => localStorage.getItem(TOKEN_KEY));
const openCache = async () => { try { return mayKeep() ? await caches.open(IMG_CACHE) : null; } catch { return null; } };

function clearSavedImages() {
  versions.clear();
  safe(() => caches.delete(IMG_CACHE).catch(() => {}));
}

// เรียกทุกครั้งที่ได้ catalog ใหม่: จำรุ่นของแต่ละรูป แล้วลบรูปที่ไม่ใช้แล้วออกจากเครื่อง
export async function syncSavedImages(assets) {
  versions.clear();
  for (const a of assets || []) {
    if (!a.sha256) continue;
    if (a.thumb) versions.set(a.thumb, a.sha256);
    if (/\.(png|jpe?g|gif|svg|webp)$/i.test(a.path || "")) versions.set(a.path, a.sha256);
  }
  const valid = new Set([...versions.keys()].map(keyFor));
  const cache = await openCache();
  if (!cache) return;
  try { for (const k of await cache.keys()) if (!valid.has(k.url)) await cache.delete(k); } catch { /* ลบไม่ได้ไม่เป็นไร */ }
}

// GitHub ส่งทุกไฟล์มาเป็นชนิดกลาง ๆ เบราว์เซอร์เดาภาพและเสียงเองได้ ยกเว้น SVG ที่ต้องบอกชนิดให้ตรงถึงจะแสดง
const typed = (path, blob) => (/\.svg$/i.test(path) ? blob.slice(0, blob.size, "image/svg+xml") : blob);

async function loadBlob(path) {
  const key = versions.has(path) ? keyFor(path) : "";
  const cache = key ? await openCache() : null;
  try {
    const hit = await cache?.match(key);
    if (hit) return typed(path, await hit.blob());
  } catch { /* อ่านที่เก็บไว้ไม่ได้ โหลดใหม่ */ }
  const res = await request(`/repos/${OWNER}/${REPO}/contents/${enc(path)}?ref=${BRANCH}`, { raw: true });
  const blob = await res.blob();
  if (cache && mayKeep()) cache.put(key, new Response(blob)).catch(() => {}); // พื้นที่เต็ม = ไม่เก็บ ใช้งานต่อได้
  return typed(path, blob);
}

// ไฟล์จริง เป็น Blob (เก็บไว้ในหน่วยความจำ ไม่โหลดซ้ำ)
const blobCache = new Map();
export function fileBlob(path) {
  if (!blobCache.has(path)) {
    const p = loadBlob(path)
      .catch((e) => { blobCache.delete(path); throw e; });
    blobCache.set(path, p);
  }
  return blobCache.get(path);
}
const urlCache = new Map();
export async function fileUrl(path) {
  if (!urlCache.has(path)) urlCache.set(path, URL.createObjectURL(await fileBlob(path)));
  return urlCache.get(path);
}
export const cachedUrl = (path) => urlCache.get(path) || "";

// รายชื่อไฟล์ในโฟลเดอร์ (ใช้หาไฟล์ meta / ไฟล์แก้ไข / ไฟล์ในโฟลเดอร์ชุดเฟรม)
export async function listDir(path) {
  try { return await request(`/repos/${OWNER}/${REPO}/contents/${enc(path)}?ref=${BRANCH}`); }
  catch (e) { if (e.kind === "notfound") return []; throw e; }
}

// ---------- เขียน: ทุกการกดเป็น commit เดียว (Git Trees API) ----------
// changes: [{ path, text }] เขียนไฟล์ข้อความ · [{ path, base64 }] เขียนไฟล์ทั่วไป
//          [{ path, from }] ย้าย/คัดลอกไฟล์เดิม (ใช้ blob เดิม ไม่ต้องอัปโหลดใหม่) · [{ path, remove: true }] ลบ
// changes เป็นฟังก์ชันได้: ({ ref, paths }) => รายการ · เรียกใหม่ทุกรอบจาก commit ล่าสุด (ใช้ตอนออกรหัส กันรหัสซ้ำเมื่อส่งพร้อมกัน)
export async function commit(message, changes, { retries = 2 } = {}) {
  const base = `/repos/${OWNER}/${REPO}/git`;
  const sent = new Map(); // เนื้อหา → sha ที่อัปแล้ว (ลองใหม่จะได้ไม่ต้องอัปไฟล์เดิมซ้ำ)
  for (let attempt = 0; ; attempt++) {
    const ref = await request(`${base}/ref/heads/${BRANCH}`);
    const parent = ref.object.sha;
    const parentCommit = await request(`${base}/commits/${parent}`);
    let blobs = null; // path → sha ของทุกไฟล์ในคลัง (โหลดเมื่อต้องใช้)
    const loadTree = async () => (blobs ??= new Map((await request(`${base}/trees/${parentCommit.tree.sha}?recursive=1`)).tree.filter((x) => x.type === "blob").map((x) => [x.path, x.sha])));
    const list = typeof changes === "function" ? await changes({ ref: parent, paths: async () => [...(await loadTree()).keys()] }) : changes;
    if (list.some((c) => c.from || c.remove)) await loadTree();

    const entries = [];
    for (const c of list) {
      if (c.remove && !blobs.has(c.path)) continue; // ไม่มีไฟล์นี้อยู่แล้ว (เช่น ไฟล์ที่ไม่มี meta) GitHub ไม่รับคำสั่งลบไฟล์ที่ไม่มี
      if (c.remove) { entries.push({ path: c.path, mode: "100644", type: "blob", sha: null }); continue; }
      if (c.from) {
        const sha = blobs.get(c.from);
        if (!sha) throw new GitHubError("notfound", "ไม่พบไฟล์ " + c.from + " ในคลัง (อาจถูกย้ายไปแล้ว) กดปุ่ม “ซิงก์แล้ว” ที่เมนูซ้าย แล้วลองใหม่");
        entries.push({ path: c.path, mode: "100644", type: "blob", sha });
        continue;
      }
      const content = c.text ?? c.base64;
      if (!sent.has(content)) sent.set(content, (await request(`${base}/blobs`, {
        method: "POST",
        body: c.text !== undefined ? { content: c.text, encoding: "utf-8" } : { content: c.base64, encoding: "base64" },
      })).sha);
      entries.push({ path: c.path, mode: "100644", type: "blob", sha: sent.get(content) });
    }
    if (!entries.length) return parent; // ไม่มีอะไรต้องแก้ (GitHub ไม่รับ commit เปล่า)
    const newTree = await request(`${base}/trees`, { method: "POST", body: { base_tree: parentCommit.tree.sha, tree: entries } });
    const newCommit = await request(`${base}/commits`, { method: "POST", body: { message, tree: newTree.sha, parents: [parent] } });
    try {
      await request(`${base}/refs/heads/${BRANCH}`, { method: "PATCH", body: { sha: newCommit.sha, force: false } });
      return newCommit.sha;
    } catch (e) {
      // มีคนส่งไฟล์เข้าคลังพร้อมกัน: เริ่มใหม่จาก commit ล่าสุด (ห้ามบังคับเขียนทับ)
      if (e.kind === "conflict" && attempt < retries) continue;
      throw e;
    }
  }
}

// commit นี้รวมอยู่ในประวัติของ head แล้วไหม (ใช้ดูว่า catalog.json สร้างหลังการแก้ของเราหรือยัง)
export async function includesCommit(head, sha) {
  if (head === sha) return true;
  const r = await request(`/repos/${OWNER}/${REPO}/compare/${sha}...${head}?per_page=1`);
  return r.status === "ahead" || r.status === "identical";
}

// อ่านไฟล์เป็น base64 สำหรับส่งขึ้น GitHub
export function toBase64(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1]);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
}

export const githubUrl = (path) => `https://github.com/${OWNER}/${REPO}/blob/${BRANCH}/${enc(path)}`;
