// เล่นเสียง/วิดีโอ และดาวน์โหลดไฟล์จริงจากคลัง
// เสียงและวิดีโอโหลดเมื่อเปิดแผงรายละเอียดเท่านั้น (ไม่โหลดตอนแสดงการ์ด)

import { h } from "../dom.js";
import { t, toast, durationText } from "../store.js";
import { fileUrl, fileBlob } from "../github.js";
import { USE_SAMPLE } from "../config.js";

// ---------- เสียง: ใช้ Audio ตัวเดียว (ไม่อยู่ใน DOM จึงไม่หยุดตอนหน้าวาดใหม่) ----------
let audio = null;
let audioPath = "";      // ไฟล์ที่เล่นอยู่ หรือกำลังโหลดเพื่อเล่น
let audioLoading = false;
let audioTurn = 0;       // เพิ่มทุกครั้งที่สั่งหยุด: ไฟล์ที่โหลดเสร็จทีหลังจะรู้ว่าถูกยกเลิกแล้ว ไม่เล่นซ้อนขึ้นมา
let audioSeek = null;    // สัดส่วน 0–1 ที่กดกรอไว้ก่อนไฟล์โหลดเสร็จ (โหลดเสร็จแล้วเริ่มเล่นจากจุดนี้)
let audioHint = 0;       // ความยาวจาก catalog ใช้ระหว่างที่ไฟล์ยังโหลดไม่เสร็จ

// ตำแหน่งที่จะแสดงบนแถบเวลา (แผงรายละเอียดใช้ตอนวาดหน้าใหม่ด้วย แถบจะได้ไม่กลับไปที่ 0)
export function audioPos(path, hint = 0) {
  const mine = audioPath === path;
  const dur = (mine && Number.isFinite(audio?.duration) && audio.duration) || hint;
  const now = !mine ? 0 : audioSeek !== null ? audioSeek * dur : audio?.currentTime || 0;
  return { now, dur, percent: dur ? Math.min(100, (now / dur) * 100) : 0, text: durationText(now) + " / " + durationText(dur) };
}

function updateAudioUi() {
  const bar = document.querySelector(".d-progress");
  const time = document.querySelector(".d-time");
  const btn = document.querySelector("[data-key='d-play']");
  if (btn) {
    const on = audioLoading || (!!audio && !audio.paused);
    btn.setAttribute("aria-label", on ? t("d.pause") : t("d.play"));
    btn.classList.toggle("playing", on);
  }
  if (!audioPath || !bar) return;
  const pos = audioPos(audioPath, audioHint);
  bar.style.width = pos.percent + "%";
  if (time) time.textContent = pos.text;
  bar.parentElement.setAttribute("aria-valuenow", String(Math.round(pos.percent)));
  bar.parentElement.setAttribute("aria-valuetext", pos.text);
}

// กรอไปที่สัดส่วน 0–1 ของความยาว · ยังไม่เคยกดเล่น = โหลดแล้วเริ่มเล่นจากจุดที่กด · หยุดอยู่ = ย้ายจุดแต่ยังหยุดอยู่
function seekAudio(path, ratio, hint) {
  const r = Math.max(0, Math.min(1, ratio));
  if (audioPath !== path) toggleAudio(path);
  audioHint = hint;
  if (audio && Number.isFinite(audio.duration)) audio.currentTime = r * audio.duration;
  else audioSeek = r;
  updateAudioUi();
}

// แถบเวลา: คลิกหรือลากเพื่อกรอ · คีย์บอร์ด: ลูกศร = 5 วินาที, Home/End = ต้น/ท้าย
export function audioTrack(path, hint = 0) {
  const pos = audioPos(path, hint);
  const seekTo = (e) => {
    const box = track.getBoundingClientRect();
    if (box.width) seekAudio(path, (e.clientX - box.left) / box.width, hint);
  };
  const track = h("div", {
    class: "d-track", role: "slider", tabindex: "0", "aria-label": t("d.seek"),
    "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": String(Math.round(pos.percent)), "aria-valuetext": pos.text,
    dataset: { key: "d-track" },
    onPointerdown: (e) => {
      if (e.button !== 0) return;
      track.setPointerCapture(e.pointerId);
      seekTo(e);
    },
    onPointermove: (e) => { if (track.hasPointerCapture(e.pointerId)) seekTo(e); },
    onKeydown: (e) => {
      const { now, dur } = audioPos(path, hint);
      const to = { ArrowLeft: now - 5, ArrowDown: now - 5, ArrowRight: now + 5, ArrowUp: now + 5, Home: 0, End: dur }[e.key];
      if (to === undefined || !dur) return;
      e.preventDefault();
      seekAudio(path, to / dur, hint);
    },
  }, h("div", { class: "d-progress", style: { width: pos.percent + "%" } }));
  return track;
}

export async function toggleAudio(path) {
  if (audioPath === path) {
    if (audioLoading) { stopAudio(); updateAudioUi(); } // กดซ้ำระหว่างโหลด = ยกเลิก
    else if (audio.paused) audio.play().catch(() => {});
    else audio.pause();
    return;
  }
  stopAudio();
  const turn = audioTurn;
  audioPath = path;
  audioLoading = true;
  updateAudioUi(); // เปลี่ยนเป็นปุ่มหยุดทันที ไม่ต้องรอโหลดเสร็จ
  try {
    const url = USE_SAMPLE ? path : await fileUrl(path); // ข้อมูลตัวอย่าง: ใช้ไฟล์ในเครื่อง ไม่เรียก GitHub
    if (turn !== audioTurn) return; // ถูกหยุดหรือเปลี่ยนไฟล์ระหว่างโหลด
    audio = new Audio(url);
    audioLoading = false;
    audio.addEventListener("loadedmetadata", () => {
      if (turn !== audioTurn || audioSeek === null) return;
      audio.currentTime = audioSeek * audio.duration;
      audioSeek = null;
    });
    for (const ev of ["timeupdate", "play", "pause", "ended", "loadedmetadata"]) audio.addEventListener(ev, updateAudioUi);
    await audio.play();
  } catch (e) {
    if (turn !== audioTurn || e.name === "AbortError") return; // กดหยุดก่อนเสียงเริ่ม ไม่ใช่ข้อผิดพลาด
    stopAudio();
    updateAudioUi();
    toast(e.message || t("d.loadFail"));
  }
}

export function stopAudio() {
  audioTurn++;
  if (audio) audio.pause();
  audio = null;
  audioPath = "";
  audioLoading = false;
  audioSeek = null;
}
// หยุดเสียงที่เล่นหรือกำลังโหลดอยู่ ถ้าไม่ใช่ไฟล์ที่เปิดดูอยู่ตอนนี้ (ปิดแผง เปลี่ยนไฟล์ หรือเปลี่ยนหน้า) · app.js เรียกทุกครั้งที่วาดหน้า
export function keepAudioOnly(path) {
  if (audioPath && audioPath !== path) stopAudio();
}
export const audioPlaying = (path) => audioPath === path && (audioLoading || (!!audio && !audio.paused));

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
