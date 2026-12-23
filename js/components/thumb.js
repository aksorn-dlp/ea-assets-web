// ภาพตัวอย่างของไฟล์ (สัดส่วน 4:3)
// มีภาพจริงจากคลังให้ใช้ภาพจริง ไม่มีให้ใช้ภาพแทนตามชนิด: เสียง = ลายคลื่นเสียง วิดีโอ = ภาพปกจาก _thumbs/ (ไม่มีก็ใช้ปกแทนพร้อมความยาว)
// ไฟล์โปร่งใสวางบนลายตาราง เพื่อให้เห็นสีจริงของไฟล์

import { h, svg } from "../dom.js";
import { durationText } from "../store.js";
import { USE_SAMPLE } from "../config.js";
import { fileUrl, cachedUrl } from "../github.js";

// โหลดภาพจริงเฉพาะการ์ดที่เลื่อนมาเห็นบนจอ (IntersectionObserver) โหลดแล้วเก็บไว้ ไม่โหลดซ้ำ
const IMG_EXT = /\.(png|jpe?g|gif|svg|webp)$/i;
const io = "IntersectionObserver" in window ? new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    io.unobserve(e.target);
    const { path, cover, full } = e.target.dataset;
    // ภาพย่อโหลดไม่ได้ (เช่น ยังสร้างไม่เสร็จ) ใช้ไฟล์จริงแทน
    fileUrl(path).catch((err) => { if (full) return fileUrl(full); throw err; }).then((url) => {
      if (!e.target.isConnected || e.target.querySelector("img")) return;
      e.target.prepend(h("img", { src: url, alt: "", class: cover === "1" ? "cover" : null, decoding: "async" }));
    }).catch(() => e.target.classList.add("load-failed"));
  }
}, { rootMargin: "200px" }) : null;

const DEFAULT_WAVE = [22, 40, 64, 48, 30, 56, 82, 70, 44, 28, 36, 60, 88, 74, 52, 34, 24, 46, 68, 58, 38, 26, 42, 30];

function wavePath(wave) {
  const n = wave.length, x0 = 22, step = (160 - x0 * 2) / n, bw = Math.max(2, step * 0.55), r = bw / 2;
  return wave.map((v, i) => {
    const hh = Math.max(4, (120 * v / 100) * 0.62);
    const x = x0 + i * step, y = 60 - hh / 2, mid = Math.max(0, hh - bw);
    return `M${(x + r).toFixed(1)} ${y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${r.toFixed(1)} ${r.toFixed(1)}v${mid.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${(-bw).toFixed(1)} 0v${(-mid).toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 0 1 ${r.toFixed(1)} ${(-r).toFixed(1)}z`;
  }).join("");
}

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
    el.append(h("img", { src: url, alt: "", class: cover ? "cover" : null, decoding: "async" }));
  } else if (isPicture && !USE_SAMPLE && io) {
    el.dataset.path = small || asset.path;
    if (small) el.dataset.full = asset.path;
    el.dataset.cover = cover ? "1" : "0";
    io.observe(el);
  } else if (asset.kind === "audio") {
    el.append(svg("0 0 160 120", [{ d: wavePath(asset.wave?.length ? asset.wave : DEFAULT_WAVE), fill: "var(--wave)" }]));
  } else if (asset.thumb && !asset.transparent) {
    // วิดีโอที่มีภาพปก (GitHub Action ตัดเฟรมไว้ใน _thumbs/) · พื้นเข้มระหว่างรอโหลด + ป้ายเล่นตรงกลาง ให้รู้ว่าเป็นวิดีโอ
    el.classList.add("video-thumb");
    const turl = cachedUrl(asset.thumb);
    if (turl) el.append(h("img", { src: turl, alt: "", class: "cover", decoding: "async" }));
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
