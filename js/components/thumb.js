// ภาพตัวอย่างของไฟล์ (สัดส่วน 4:3)
// มีภาพจริงจากคลังให้ใช้ภาพจริง ไม่มีให้ใช้ภาพแทนตามชนิด: เสียง = รูปตามหมวด (audio-art.js) วิดีโอ = ภาพปกจาก _thumbs/ (ไม่มีก็ใช้ปกแทนพร้อมความยาว)
// ไฟล์โปร่งใสวางบนลายตาราง เพื่อให้เห็นสีจริงของไฟล์

import { h, svg } from "../dom.js";
import { durationText } from "../store.js";
import { USE_SAMPLE } from "../config.js";
import { fileUrl, cachedUrl } from "../github.js";
import { audioArt } from "./audio-art.js";

// โหลดภาพจริงเฉพาะการ์ดที่เลื่อนมาเห็นบนจอ (IntersectionObserver) โหลดแล้วเก็บไว้ ไม่โหลดซ้ำ
// หน้าวาดใหม่ทุกครั้ง ถ้าสร้าง <img> ใหม่ด้วย เบราว์เซอร์อาจโหลดภาพซ้ำและเห็นเป็นกระพริบ
// จึงเก็บ <img> ที่โหลดเสร็จแล้วไว้หมุนใช้: ใบหนึ่งอยู่บนหน้าเดิม (กำลังจางออก) อีกใบขึ้นหน้าใหม่
const pool = new Map();    // url → [<img>]
const taken = new Set();   // หยิบไปแล้วในการวาดรอบนี้ แต่ยังไม่ได้ขึ้นหน้า
function newImg(url) {
  const img = h("img", { alt: "", decoding: "sync", src: url });
  pool.set(url, [...(pool.get(url) || []), img]);
  return img;
}
function takeImg(url, cover) {
  const img = (pool.get(url) || []).find((x) => !x.isConnected && !taken.has(x)) || newImg(url);
  if (!taken.size) queueMicrotask(() => taken.clear());
  taken.add(img);
  img.className = cover ? "cover" : "";
  return img;
}
// โหลดครั้งแรก: รอให้เสร็จก่อนนำขึ้นการ์ด แล้วเตรียมใบสำรองไว้
async function prepare(url) {
  if (pool.has(url)) return;
  const img = newImg(url);
  await new Promise((done) => { img.onload = img.onerror = done; });
  newImg(url);
}
const IMG_EXT = /\.(png|jpe?g|gif|svg|webp)$/i;
const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    io.unobserve(e.target);
    const { path, cover, full } = e.target.dataset;
    // ภาพย่อโหลดไม่ได้ (เช่น ยังสร้างไม่เสร็จ) ใช้ไฟล์จริงแทน
    fileUrl(path).catch((err) => { if (full) return fileUrl(full); throw err; }).then(async (url) => {
      await prepare(url);
      if (!e.target.isConnected || e.target.querySelector("img")) return;
      e.target.prepend(takeImg(url, cover === "1"));
    }).catch(() => e.target.classList.add("load-failed"));
  }
}, { rootMargin: "200px" }) : null;

// blobUrl: ที่อยู่ภาพจริงที่โหลดแล้ว (ขั้นที่ 3) · showDuration: แสดงป้ายความยาวมุมขวาล่าง
export function thumb(asset, { blobUrl = "", showDuration = false } = {}) {
  const sub = asset.sub || "";
  const el = h("div", { class: "thumb" });

  if (asset.transparent) el.classList.add("checker");
  if (sub === "brand/fonts" || sub === "brand/logos") el.classList.add("plain");

  const isPicture = (asset.kind === "image" || ["brand/logos", "brand/covers"].includes(sub)) && (blobUrl || IMG_EXT.test(asset.path || ""));
  const cover = !asset.transparent && sub !== "brand/logos";
  // รูปที่มีภาพย่อ (_thumbs/….webp) โหลดภาพย่อแทนไฟล์เต็ม · ไฟล์เต็มโหลดเมื่อกดดูภาพใหญ่หรือดาวน์โหลด
  const small = isPicture && asset.thumb ? asset.thumb : "";
  const url = blobUrl || (small && cachedUrl(small)) || (asset.path ? cachedUrl(asset.path) : "");
  if (isPicture && url) {
    el.append(blobUrl ? h("img", { src: url, alt: "", class: cover ? "cover" : null }) : takeImg(url, cover));
  } else if (isPicture && !USE_SAMPLE && io) {
    el.dataset.path = small || asset.path;
    if (small) el.dataset.full = asset.path;
    el.dataset.cover = cover ? "1" : "0";
    io.observe(el);
  } else if (asset.kind === "audio") {
    el.append(audioArt(sub));
  } else if (asset.thumb && !asset.transparent) {
    // วิดีโอที่มีภาพปก (GitHub Action ตัดเฟรมไว้ใน _thumbs/) · พื้นเข้มระหว่างรอโหลด + ป้ายเล่นตรงกลาง ให้รู้ว่าเป็นวิดีโอ
    el.classList.add("video-thumb");
    const turl = cachedUrl(asset.thumb);
    if (turl) el.append(takeImg(turl, true));
    else if (USE_SAMPLE) el.append(h("img", { src: asset.thumb, alt: "", class: "cover", decoding: "async", onError: (e) => e.target.remove() }));
    else if (io) { el.dataset.path = asset.thumb; el.dataset.cover = "1"; io.observe(el); }
    el.append(h("span", { class: "play-badge", "aria-hidden": "true" }, svg("0 0 24 24", [{ d: "M9 6.5l9 5.5-9 5.5z", fill: "currentColor" }])));
  } else if ((asset.kind === "video" || ["brand/intro", "brand/outro"].includes(sub)) && !asset.transparent) {
    el.append(svg("0 0 160 120", [
      { tag: "rect", width: 160, height: 120, fill: "#101820" },
      { tag: "rect", y: 90, width: 160, height: 30, fill: "#241147" },
      { tag: "circle", cx: 80, cy: 52, r: 18, fill: "#FFFFFF", "fill-opacity": 0.92 },
      { d: "M75 43 L89 52 L75 61 Z", fill: "#101820" },
    ]));
  } else if (sub === "brand/fonts") {
    el.append(h("div", { class: "font-sample" }, h("b", null, "Aa กข"), h("span", null, "ABC abc 123")));
  } else if (sub === "brand/colors") {
    el.append(svg("0 0 160 120", ["#753BBD", "#FFB81C", "#101820", "#53565A", "#D9D9D6"].map((fill, i) => ({ tag: "rect", x: i * 32, width: 32, height: 120, fill })), { preserveAspectRatio: "none" }));
  }

  if (showDuration && asset.duration && sub !== "brand/templates") {
    el.append(h("span", { class: "duration" }, durationText(asset.duration)));
  }
  return el;
}
