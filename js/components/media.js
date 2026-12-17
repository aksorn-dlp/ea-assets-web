// เล่นเสียง/วิดีโอ และดาวน์โหลดไฟล์จริงจากคลัง
// เสียงและวิดีโอโหลดเมื่อเปิดแผงรายละเอียดเท่านั้น (ไม่โหลดตอนแสดงการ์ด)

import { h } from "../dom.js";
import { t, toast, durationText } from "../store.js";
import { fileUrl, fileBlob } from "../github.js";
import { USE_SAMPLE } from "../config.js";

// ---------- เสียง: ใช้ Audio ตัวเดียว (ไม่อยู่ใน DOM จึงไม่หยุดตอนหน้าวาดใหม่) ----------
let audio = null;
let audioPath = "";

function updateAudioUi() {
  const bar = document.querySelector(".d-progress");
  const time = document.querySelector(".d-time");
  const btn = document.querySelector("[data-key='d-play']");
  if (!audio || !bar) return;
  const dur = audio.duration || 0;
  bar.style.width = dur ? (audio.currentTime / dur) * 100 + "%" : "0";
  if (time) time.textContent = durationText(audio.currentTime) + " / " + durationText(dur);
  if (btn) {
    btn.setAttribute("aria-label", audio.paused ? t("d.play") : t("d.pause"));
    btn.classList.toggle("playing", !audio.paused);
  }
}

export async function toggleAudio(path) {
  if (audio && audioPath === path) {
    if (audio.paused) audio.play(); else audio.pause();
    return;
  }
  stopAudio();
  try {
    const url = USE_SAMPLE ? path : await fileUrl(path); // ข้อมูลตัวอย่าง: ใช้ไฟล์ในเครื่อง ไม่เรียก GitHub
    audio = new Audio(url);
    audioPath = path;
    for (const ev of ["timeupdate", "play", "pause", "ended", "loadedmetadata"]) audio.addEventListener(ev, updateAudioUi);
    await audio.play();
  } catch (e) {
    toast(e.message || t("d.loadFail"));
  }
}

export function stopAudio() {
  if (audio) { audio.pause(); audio = null; audioPath = ""; }
}
// หยุดเสียงที่เล่นอยู่ ถ้าไม่ใช่ไฟล์ที่เปิดดูอยู่ตอนนี้ (ปิดแผง เปลี่ยนไฟล์ หรือเปลี่ยนหน้า) · app.js เรียกทุกครั้งที่วาดหน้า
export function keepAudioOnly(path) {
  if (audio && audioPath !== path) stopAudio();
}
export const audioPlaying = (path) => !!audio && audioPath === path && !audio.paused;

// ---------- วิดีโอ: เก็บ element ไว้ใช้ซ้ำ ตอนหน้าวาดใหม่วิดีโอจะไม่เริ่มใหม่ ----------
const videos = new Map();
// poster: ภาพปกจาก _thumbs/ (ถ้ามี) แสดงก่อนกดเล่น แทนจอดำ
export function videoEl(path, transparent, label = "", poster = null) {
  if (!videos.has(path)) {
    const v = h("video", { class: "d-video" + (transparent ? " checker" : ""), controls: true, playsinline: true, preload: "metadata", "aria-label": label || path.split("/").pop() });
    if (USE_SAMPLE) { v.src = path; if (poster && !transparent) v.poster = poster; } // ข้อมูลตัวอย่าง: ใช้ไฟล์ในเครื่อง (ไม่มีก็ว่างไว้)
    else {
      if (poster && !transparent) fileUrl(poster).then((url) => { v.poster = url; }).catch(() => {});
      fileUrl(path).then((url) => { v.src = url; }).catch((e) => toast(e.message || t("d.loadFail")));
    }
    videos.set(path, v);
  }
  return videos.get(path);
}

// ---------- ดาวน์โหลด: ใช้ไฟล์ที่โหลดไว้แล้ว แล้วสั่งดาวน์โหลดผ่านลิงก์ <a download> ----------
export async function downloadFile(path, name) {
  toast(t("d.downloading"));
  try {
    const blob = await fileBlob(path);
    const url = URL.createObjectURL(blob);
    const a = h("a", { href: url, download: name || path.split("/").pop() });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  } catch (e) {
    toast(e.message || t("d.loadFail"));
  }
}
