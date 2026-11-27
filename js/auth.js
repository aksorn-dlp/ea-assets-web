// ล็อกอินด้วย GitHub App: ส่วนระดับล่าง (PKCE · เก็บบัตรผ่านในเครื่อง · ต่ออายุอัตโนมัติ · คุยกับตัวกลางแลกบัตรผ่าน)
// ขั้นตอนทั้งหมดของการล็อกอินอยู่ใน login.js · ไฟล์นี้ห้าม import github.js (กันวนกัน)
//
// ความปลอดภัย: client secret ไม่อยู่ที่นี่ (อยู่ที่ตัวกลาง auth-worker) · เว็บเก็บแค่บัตรผ่านของผู้ใช้เองในเบราว์เซอร์
// บัตรผ่านใช้ได้ ~8 ชั่วโมง ต่ออายุให้เองเบื้องหลัง (ใบต่ออายุทน ~6 เดือน และเปลี่ยนใบใหม่ทุกครั้งที่ต่อ)

import { AUTH_CLIENT_ID, AUTH_WORKER_URL } from "./config.js";

const SESSION_KEY = "ea-gh-app-session";
const PENDING_KEY = "ea-oauth-pending";
const SKEW_MS = 60 * 1000; // ต่ออายุก่อนหมด 1 นาที

const safe = (fn, fallback = null) => { try { return fn(); } catch { return fallback; } };

export class AuthError extends Error {
  constructor(kind, message) { super(message); this.kind = kind; }
}

// เปิดใช้การล็อกอินเมื่อตั้งค่าครบ (ว่าง = ใช้หน้ากุญแจแบบเดิมอย่างเดียว)
export const authEnabled = () => !!(AUTH_CLIENT_ID && AUTH_WORKER_URL);

// callback URL = หน้าเว็บนี้ (ไม่รวม # และ ?) ต้องตรงกับที่ลงทะเบียนไว้ใน GitHub App
export const callbackUrl = () => location.origin + location.pathname;

// ---------- PKCE ----------
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
const randomString = (n) => b64url(crypto.getRandomValues(new Uint8Array(n)));
export async function challengeOf(verifier) {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

// เริ่มล็อกอิน: จำ state กับ verifier ไว้ในแท็บนี้ แล้วพาไปหน้าอนุญาตของ GitHub
export async function startLogin() {
  const state = randomString(24);
  const verifier = randomString(48); // 64 ตัวอักษร (ต้องยาว 43–128)
  const challenge = await challengeOf(verifier);
  safe(() => sessionStorage.setItem(PENDING_KEY, JSON.stringify({ state, verifier, at: Date.now() })));
  const q = new URLSearchParams({
    client_id: AUTH_CLIENT_ID, redirect_uri: callbackUrl(), state,
    code_challenge: challenge, code_challenge_method: "S256",
  });
  location.assign("https://github.com/login/oauth/authorize?" + q);
}

export const takePending = () => {
  const p = safe(() => JSON.parse(sessionStorage.getItem(PENDING_KEY) || "null"));
  safe(() => sessionStorage.removeItem(PENDING_KEY));
  return p && Date.now() - p.at < 15 * 60 * 1000 ? p : null; // ค้างเกิน 15 นาทีถือว่าหมดอายุ
};

// ---------- ตัวกลาง ----------
async function callWorker(path, body) {
  let res;
  try {
    res = await fetch(AUTH_WORKER_URL.replace(/\/+$/, "") + path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
  } catch {
    throw new AuthError("offline", "ติดต่อ GitHub ไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่");
  }
  let data = null;
  try { data = await res.json(); } catch { /* ไม่มีเนื้อหา */ }
  if (!res.ok || !data?.access_token) throw new AuthError("rejected", data?.error || "status_" + res.status);
  return data;
}

export const exchangeCode = (code, verifier) =>
  callWorker("/exchange", { code, code_verifier: verifier, redirect_uri: callbackUrl() });

// ---------- เก็บบัตรผ่านในเครื่อง ----------
const readSession = () => safe(() => JSON.parse(localStorage.getItem(SESSION_KEY) || "null"));
export const hasAppSession = () => !!readSession();

export function saveSession(data) {
  const now = Date.now();
  safe(() => localStorage.setItem(SESSION_KEY, JSON.stringify({
    access: data.access_token,
    accessExp: data.expires_in ? now + data.expires_in * 1000 : 0, // 0 = ไม่มีวันหมด (แอปปิดการหมดอายุ)
    refresh: data.refresh_token || "",
    refreshExp: data.refresh_token_expires_in ? now + data.refresh_token_expires_in * 1000 : 0,
  })));
}
export const clearSession = () => safe(() => localStorage.removeItem(SESSION_KEY));

// ---------- ต่ออายุอัตโนมัติ ----------
const fresh = (s) => s && (!s.accessExp || s.accessExp - Date.now() > SKEW_MS);
let inflight = null;

async function doRefresh(force) {
  let s = readSession();
  if (!s) return "";
  if (!force && fresh(s)) return s.access; // แท็บอื่นต่ออายุให้แล้ว
  if (!s.refresh || (s.refreshExp && s.refreshExp <= Date.now())) { clearSession(); return ""; }
  try {
    const data = await callWorker("/refresh", { refresh_token: s.refresh });
    saveSession(data);
    return data.access_token;
  } catch (e) {
    if (e.kind === "offline") throw e; // เน็ตหลุด: เก็บบัตรผ่านไว้ ลองใหม่ทีหลัง
    // ใบต่ออายุใช้ได้ครั้งเดียว: ถ้าแท็บอื่นเพิ่งต่อไปแล้ว ให้ใช้ของใหม่ที่เขาเก็บไว้
    s = readSession();
    if (fresh(s)) return s.access;
    clearSession();
    return "";
  }
}

// บัตรผ่านที่ใช้ได้ตอนนี้ (ต่ออายุให้ถ้าใกล้หมด) · คืน "" ถ้าต้องล็อกอินใหม่
export async function appAccessToken({ force = false } = {}) {
  const s = readSession();
  if (!s) return "";
  if (!force && fresh(s)) return s.access;
  if (!inflight) {
    // แท็บเดียวกันเรียกพร้อมกันหลายครั้ง = ต่ออายุครั้งเดียว · หลายแท็บ = ใช้ Web Locks ผลัดกันทำ (ใบต่ออายุใช้ได้ครั้งเดียว)
    const run = () => doRefresh(force);
    inflight = (navigator.locks ? navigator.locks.request("ea-token-refresh", run) : run())
      .finally(() => { inflight = null; });
  }
  return inflight;
}
