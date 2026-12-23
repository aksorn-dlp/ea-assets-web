// หน้าต่างเพิ่มไฟล์เข้าคลังด้วยตัวเอง (วิธีที่ 2) กว้าง 980px จบในหน้าต่างเดียว ไม่ต้องเลื่อน
// ซ้าย: (1) ไฟล์ + รหัสที่จะได้ + ไฟล์แก้ไข · ขวา: (2) หมวดและชื่อ แท็ก ระดับชั้น sprite (3) คำอธิบาย
// บังคับ: ไฟล์ หมวด ชื่อที่แสดง · ระบบตั้งรหัสให้ · ตรวจชนิด ขนาด และไฟล์ซ้ำก่อนส่ง

import { imageHasAlpha } from "./image-alpha.js";
import { h, icon } from "../dom.js";
import { state, t, emit, assets, nextCodeFor, addAssetLocal, navigate, sizeText, toast, webLink } from "../store.js";
import { uploadAsset } from "../actions.js";
import { toBase64 } from "../github.js";
import { KINDS, SUBS, subsOf, subInfo, kindLabel, catKey, charFieldOf } from "../categories.js";
import { USE_SAMPLE } from "../config.js";
import { thumb } from "./thumb.js";
import { tagPicker, withDraft } from "./tag-picker.js";
import { charPicker } from "./char-picker.js";
import { gradeText } from "./card.js";
import { genFresh, genHasInput, genMeta, genBox } from "./upload-gen.js";

const MAX = 25 * 1024 * 1024;
const MAX_SOURCE = 50 * 1024 * 1024;
const ACCEPT = {
  "images/characters": ["png", "jpg", "jpeg", "svg", "gif"],
  "images/illustrations": ["png", "jpg", "jpeg", "svg", "gif"],
  "images/scenes": ["jpg", "jpeg", "png"],
  "audio/sfx": ["mp3", "wav"], "audio/music": ["mp3", "wav"], "audio/voice": ["mp3", "wav"],
  "video/transitions": ["mp4", "webm", "mov"], "video/clips": ["mp4", "webm", "mov"],
  "brand/intro": ["mp4", "mov"], "brand/outro": ["mp4", "mov"],
  "brand/covers": ["png", "jpg", "jpeg"], "brand/logos": ["svg", "png"],
  "brand/fonts": ["ttf", "otf", "woff2"], "brand/colors": ["json", "ase"], "brand/templates": ["zip"],
};
const ACCEPT_TEXT = {
  "images/characters": "PNG, JPG, SVG, GIF", "images/illustrations": "PNG, JPG, SVG, GIF", "images/scenes": "JPG, PNG (16:9 หรือ 9:16)",
  "audio/sfx": "MP3, WAV", "audio/music": "MP3, WAV", "audio/voice": "MP3, WAV",
  "video/transitions": "MP4, WebM (โปร่งใส), MOV", "video/clips": "MP4, WebM (โปร่งใส), MOV",
  "brand/intro": "MP4, MOV", "brand/outro": "MP4, MOV", "brand/covers": "PNG, JPG", "brand/logos": "SVG, PNG",
  "brand/fonts": "TTF, OTF, WOFF2", "brand/colors": "JSON, ASE", "brand/templates": "ZIP โฟลเดอร์ HyperFrames",
};
const NEED_ORI = ["images/scenes", "video/transitions", "video/clips", "brand/intro", "brand/outro", "brand/covers", "brand/templates"];
const SOURCE_EXT = ["psd", "ai", "aep", "prproj", "wav"];

// ค่าทั้งหมดในหน้าต่าง (อยู่ในไฟล์นี้ ไม่ต้องจำข้ามการรีเฟรช)
let U = null;

function fresh(request) {
  return {
    file: null, info: null, url: "", checking: false,
    sub: "", name: "", slug: "", editFile: false,
    tags: [], tagDraft: "", tagMenu: false, chars: [],
    grades: [], sprite: false, frames: 8, fps: 12,
    desc: request ? t("up.reqFor", { what: request.what }) : "",
    request: request || null,
    srcMode: "", srcFile: null, srcLink: "",
    sending: false, done: null,
    ...genFresh(),
  };
}

export const uploadOpen = () => !!U;

export function openUpload(request) {
  if (!request?.what) request = null; // เปิดจากปุ่มทั่วไปจะส่ง event มา ไม่ใช่คำขอ
  // เปิดจากหน้าคลังสื่อที่เลือกหมวดย่อยไว้ ให้เลือกหมวดนั้นไว้ก่อน
  U = fresh(request);
  const cat = state.route.params.cat || "";
  const sub = SUBS.find((s) => catKey(s.sub) === cat);
  if (sub) U.sub = sub.sub;
  emit();
}

// มีข้อมูลที่พิมพ์/เลือกไว้แล้วไหม (ไม่นับคำอธิบายที่เติมให้เองจากคำขอของ Claude)
function hasInput() {
  const prefill = U.request ? t("up.reqFor", { what: U.request.what }) : "";
  return !!(U.file || U.name.trim() || U.tags.length || U.tagDraft.trim() || U.chars.length || U.grades.length || (U.desc.trim() && U.desc !== prefill) || U.srcFile || U.srcLink.trim() || genHasInput(U));
}

// เมนูแท็กเปิดอยู่: Esc ปิดเมนูก่อน แล้วโฟกัสกลับที่ปุ่ม "+ เลือก" (คืนค่า true = ปิดเมนูแล้ว)
export function closeUploadMenu() {
  if (!U?.tagMenu) return false;
  set({ tagMenu: false });
  document.querySelector("[data-key='tag-pick']")?.focus();
  return true;
}

export function closeUpload({ force = false } = {}) {
  if (!U) return;
  if (U.sending && !force) return; // กำลังส่งไฟล์: ปิดไม่ได้จนกว่าจะเสร็จ (ไม่อย่างนั้นจะไม่เห็นผลว่าส่งสำเร็จไหม)
  if (!force && !U.done && hasInput() && !confirm(t("up.confirmClose"))) return;
  if (U.url) URL.revokeObjectURL(U.url);
  U = null;
  emit();
}

const set = (patch) => { Object.assign(U, patch); emit(); };
const ext = (name) => (name.split(".").pop() || "").toLowerCase();

function slugFrom(name) {
  const stem = name.replace(/\.[^.]+$/, "").toLowerCase();
  const s = stem.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").replace(/^(?:[a-z]+-\d{3}-)/, "");
  return s || "file";
}

// อ่านขนาดภาพ/วิดีโอ ความยาวเสียง ความโปร่งใส และ sha256 ในเบราว์เซอร์
async function analyze(file) {
  const info = { ext: ext(file.name), bytes: file.size, width: 0, height: 0, duration: null, transparent: null, sha256: "" };
  const url = URL.createObjectURL(file);
  try {
    if (file.type.startsWith("image/") || ["png", "jpg", "jpeg", "gif", "svg"].includes(info.ext)) {
      const img = new Image();
      img.src = url;
      await img.decode().catch(() => {});
      info.width = img.naturalWidth; info.height = img.naturalHeight;
      if (info.ext === "png") {
        const head = new Uint8Array(await file.slice(0, 64 * 1024).arrayBuffer());
        const ct = head[25];
        const canAlpha = ct === 4 || ct === 6 || new TextDecoder("latin1").decode(head).includes("tRNS");
        info.transparent = canAlpha ? imageHasAlpha(img) ?? true : false; // เก็บความโปร่งใสได้ ≠ โปร่งใสจริง ต้องดูพิกเซล
      } else info.transparent = info.ext === "svg" || info.ext === "gif" ? true : false;
    } else if (file.type.startsWith("video/") || file.type.startsWith("audio/") || ["mp4", "webm", "mov", "mp3", "wav"].includes(info.ext)) {
      const el = document.createElement(file.type.startsWith("audio/") || ["mp3", "wav"].includes(info.ext) ? "audio" : "video");
      el.preload = "metadata";
      el.src = url;
      await new Promise((res) => { el.onloadedmetadata = res; el.onerror = res; setTimeout(res, 4000); });
      info.duration = Number.isFinite(el.duration) ? Math.round(el.duration * 100) / 100 : null;
      info.width = el.videoWidth || 0; info.height = el.videoHeight || 0;
      info.transparent = info.ext === "webm" ? null : false;
    }
    if (file.size <= MAX) {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      info.sha256 = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  } catch { /* อ่านข้อมูลบางอย่างไม่ได้ก็ยังส่งได้ */ }
  return { info, url };
}

async function chooseFile(file) {
  if (!file) return;
  if (U.url) URL.revokeObjectURL(U.url);
  set({ file, info: null, url: "", checking: true, slug: slugFrom(file.name), name: U.name || file.name.replace(/\.[^.]+$/, "") });
  const { info, url } = await analyze(file);
  if (!U || U.file !== file) { URL.revokeObjectURL(url); return; }
  // ยังไม่ได้เลือกหมวด: เดาประเภทจากชนิดไฟล์ (ผู้ใช้เปลี่ยนได้)
  if (!U.sub) {
    if (["mp3", "wav"].includes(info.ext)) U.sub = "audio/sfx";
    else if (["mp4", "mov", "webm"].includes(info.ext)) U.sub = "video/clips";
    else if (["ttf", "otf", "woff2"].includes(info.ext)) U.sub = "brand/fonts";
  }
  set({ info, url, checking: false, sprite: info.ext === "gif" ? false : U.sprite });
}

// ปัญหาของไฟล์ที่ทำให้ส่งไม่ได้ (null = ผ่าน)
function fileProblem() {
  if (!U.file || !U.info) return null;
  if (U.file.size > MAX) return { kind: "size", text: t("up.sizeBad", { size: sizeText(U.file.size) }) };
  if (U.sub && !ACCEPT[U.sub].includes(U.info.ext)) {
    return { kind: "type", text: t("up.typeBad", { sub: subInfo(U.sub).label, ext: U.info.ext, accept: ACCEPT_TEXT[U.sub] }) };
  }
  const dup = U.info.sha256 && assets().find((a) => a.sha256 === U.info.sha256);
  if (dup) return { kind: "dup", text: t("up.dup", { code: dup.code, name: dup.name }), dup };
  if (U.srcFile && U.srcFile.size > MAX_SOURCE) return { kind: "src", text: t("up.srcTooBig", { size: sizeText(U.srcFile.size) }) };
  return null;
}

// จำนวนเฟรมและ fps ของ sprite sheet ต้องเป็นเลขเต็มตั้งแต่ 1 ขึ้นไป · ลิงก์ไฟล์แก้ไขต้องเป็นลิงก์เว็บ
const count = (v) => /^[1-9]\d{0,3}$/.test(String(v).trim());
const spriteOn = () => U.sprite && subInfo(U.sub)?.kind === "image" && U.info?.ext !== "gif";
const spriteOk = () => !spriteOn() || (count(U.frames) && count(U.fps));
const linkOk = () => U.srcMode !== "link" || !U.srcLink.trim() || !!webLink(U.srcLink);

const slugOk = () => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(U.slug);

function currentCode() {
  const s = subInfo(U.sub);
  return s ? nextCodeFor(s.prefix) : "";
}

function fileName(code) {
  const e = U.info?.ext === "jpeg" ? "jpg" : U.info?.ext || ext(U.file?.name || "");
  return code.toLowerCase().replace(" ", "-") + "-" + (U.slug || "file") + "." + e;
}

async function submit() {
  set({ sending: true, tags: withDraft(U.tags, U.tagDraft), tagDraft: "" });
  const shown = currentCode();
  try {
    let asset;
    if (USE_SAMPLE) asset = describe(shown).asset;
    else {
      const main = await toBase64(U.file);
      const src = U.srcMode === "file" && U.srcFile ? await toBase64(U.srcFile) : "";
      // กันรหัสชน: รหัสจริงออกตอนส่ง จากไฟล์ที่อยู่ในคลังขณะนั้น (อาจเลื่อนจากที่แสดงไว้ ถ้ามีคนส่งก่อน)
      asset = await uploadAsset({
        name: U.name.trim(), prefix: subInfo(U.sub).prefix, request: U.request,
        build: (code) => {
          const d = describe(code);
          const files = [{ path: d.asset.path, base64: main }];
          if (d.meta.sourceFile) files.push({ path: U.sub + "/" + d.meta.sourceFile, base64: src });
          return { ...d, files };
        },
      });
    }
    addAssetLocal(asset);
    if (!U) return; // (กันไว้) หน้าต่างถูกปิดระหว่างส่ง
    set({ sending: false, done: { code: asset.code, path: asset.path, sub: U.sub, renumbered: asset.code !== shown } });
  } catch (e) {
    if (!e?.kind) console.error(e);
    toast(t("save.fail") + " " + (e?.kind ? e.message : t("save.failOther")), { ms: 12000 });
    if (U) set({ sending: false });
  }
}

// ข้อมูลที่จะเขียนเข้าคลังของรหัสนี้: meta = ไฟล์ .meta.json · asset = รายการที่แสดงในหน้าเว็บทันที
function describe(code) {
  const file = fileName(code);
  const path = U.sub + "/" + file;
  const s = subInfo(U.sub);
  const isImage = s.kind === "image";
  const frames = spriteOn() && U.info?.width
    ? { w: Math.round(U.info.width / U.frames), h: U.info.height, n: Number(U.frames), fps: Number(U.fps) } : null;
  const sourceFile = U.srcMode === "file" && U.srcFile ? file.replace(/\.[^.]+$/, "") + ".source." + ext(U.srcFile.name) : null;
  const sourceLink = (U.srcMode === "link" && webLink(U.srcLink)) || null;
  const by = state.login || t("up.noKeyName");
  const gen = genMeta(U); // ข้อมูลการเจนที่กรอกเอง (ไม่กรอก = null)

  // ไฟล์ meta (ข้อมูลประกอบ) ข้างไฟล์จริง
  const meta = {
    code, name: U.name.trim(), usage: U.desc.trim() || null, tags: U.tags.slice(), characters: charFieldOf(U.sub) ? U.chars.slice() : [], character: (charFieldOf(U.sub) && U.chars[0]) || null, mood: null, word: null,
    orientation: orientation(), loop: false, source: "team-upload", prompt: gen.prompt, createdForClip: null, uploadedBy: by,
    transparent: U.info?.transparent ?? null, duration: U.info?.duration ?? null,
    dimensions: U.info?.width ? U.info.width + "x" + U.info.height : null, role: null, grades: U.grades.slice(),
    motion: isImage ? (frames || U.info?.ext === "gif" ? "animated" : "static") : null, frames, sourceFile, sourceLink,
    ...(gen.generation ? { generation: gen.generation } : {}),
  };
  const asset = {
    ...meta, id: path, kind: s.kind, sub: U.sub, path, file, bytes: U.file.size,
    sourceType: sourceFile ? ext(U.srcFile.name) : sourceLink ? "link" : null, sourceBytes: sourceFile ? U.srcFile.size : null,
    format: (U.info?.ext === "jpeg" ? "jpg" : U.info?.ext || "").toUpperCase(), updatedAt: new Date().toISOString(),
    color: null, sha256: U.info?.sha256 || null,
  };
  return { meta, asset };
}

function orientation() {
  const i = U.info;
  if (!i?.width || !NEED_ORI.includes(U.sub)) return null;
  const r = i.width / i.height;
  if (Math.abs(r - 16 / 9) < 0.02) return "landscape";
  if (Math.abs(r - 9 / 16) < 0.02) return "portrait";
  return null;
}

// ---------- ส่วนแสดงผล ----------
const stepHead = (n, label, extra) => h("div", { class: "up-step" }, h("span", { class: "up-num" }, String(n)), h("span", { class: "up-step-label" }, label), extra);

function fileBox() {
  const accept = U.sub ? ACCEPT[U.sub].map((e) => "." + e).join(",") : "";
  const input = h("input", {
    type: "file",
    class: "visually-hidden",
    id: "up-file",
    "aria-label": t("up.pick"),
    accept: accept || null,
    tabindex: "-1",
    onChange: (e) => chooseFile(e.target.files[0]),
  });
  const pick = () => input.click();
  const onDrop = (e) => { e.preventDefault(); chooseFile(e.dataTransfer.files[0]); };
  const dragProps = { onDragover: (e) => e.preventDefault(), onDrop };

  if (!U.file) {
    return h("div", { class: "up-drop empty", ...dragProps },
      input,
      icon("plus", "icon up-drop-icon"),
      h("b", null, t("up.drop")),
      h("span", null, t("up.dropOr")),
      h("button", { class: "btn-small", type: "button", dataset: { key: "up-pick" }, onClick: pick }, t("up.pick")),
    );
  }
  const i = U.info;
  const fake = U.sub ? { kind: subInfo(U.sub).kind, sub: U.sub, transparent: i?.transparent, duration: i?.duration } : { kind: "image", transparent: i?.transparent };
  const problem = fileProblem();
  const meta = i ? [
    (i.ext || "").toUpperCase() + (i.transparent ? " " + t("up.transparent") : ""),
    i.width ? i.width + " × " + i.height : "",
    i.duration ? Math.round(i.duration * 10) / 10 + " วินาที" : "",
    sizeText(U.file.size),
  ].filter(Boolean).join(" · ") : t("up.checking");
  return h("div", { class: "up-drop", ...dragProps },
    input,
    h("div", { class: "up-thumb" }, thumb(fake, { blobUrl: U.url && (fake.kind === "image" || ["brand/logos", "brand/covers"].includes(U.sub)) ? U.url : "" })),
    h("div", { class: "up-file-info" },
      h("span", { class: "up-file-name", translate: "no" }, U.file.name),
      h("span", { class: "up-file-meta" }, meta, " ",
        i && U.file.size <= MAX && !problem ? h("span", { class: "ok" }, t("up.sizeOk")) : null),
      h("button", { class: "btn-small", type: "button", dataset: { key: "up-pick" }, onClick: pick }, t("up.change")),
    ),
  );
}

function codeBox() {
  const code = currentCode();
  return h("div", { class: "up-code-box" },
    h("div", { class: "up-code-head" },
      h("span", null, t("up.codeLabel")),
      U.sub && U.file ? h("button", {
        class: "btn-link",
        type: "button",
        "aria-expanded": U.editFile ? "true" : "false",
        dataset: { key: "up-edit-file" },
        onClick: () => set({ editFile: !U.editFile }),
      }, U.editFile ? t("up.editDone") : t("up.editFile")) : null,
    ),
    h("span", { class: "up-code" + (code ? "" : " wait"), translate: "no" }, code || t("up.codeWait")),
    code && U.file && !U.editFile ? h("span", { class: "up-path", translate: "no" }, U.sub + "/" + fileName(code)) : null,
    code && U.editFile ? [
      h("label", { for: "up-slug", class: "field-label small" }, t("up.fileLabel")),
      h("div", { class: "up-slug" + (slugOk() ? "" : " bad") },
        h("span", { translate: "no" }, code.toLowerCase().replace(" ", "-") + "-"),
        h("input", {
          id: "up-slug", name: "filename", autocomplete: "off", spellcheck: "false", value: U.slug, dataset: { key: "up-slug" },
          onInput: (e) => set({ slug: e.target.value.toLowerCase().replace(/\s+/g, "-") }),
        }),
      ),
      h("span", { class: "up-hint" + (slugOk() ? "" : " bad") }, slugOk() ? t("up.fileHint") : t("up.fileBad")),
    ] : null,
  );
}

function sourceBox() {
  const srcInput = h("input", {
    type: "file", class: "visually-hidden", tabindex: "-1", "aria-label": t("up.srcAttach"), accept: SOURCE_EXT.map((e) => "." + e).join(","),
    onChange: (e) => set({ srcFile: e.target.files[0] || null, srcMode: "file" }),
  });
  return h("div", { class: "up-source" },
    h("span", { class: "field-label" }, t("up.source") + " ", h("span", { class: "muted" }, t("up.optional"))),
    h("div", { class: "up-source-btns" },
      h("button", { type: "button", "aria-pressed": U.srcMode === "file" ? "true" : "false", dataset: { key: "up-src-file" }, onClick: () => { set({ srcMode: "file" }); srcInput.click(); } }, t("up.srcAttach")),
      h("button", { type: "button", "aria-pressed": U.srcMode === "link" ? "true" : "false", dataset: { key: "up-src-link" }, onClick: () => set({ srcMode: U.srcMode === "link" ? "" : "link" }) }, t("up.srcLink")),
      srcInput,
    ),
    U.srcMode === "file" && U.srcFile ? h("span", { class: "up-src-file", translate: "no" }, U.srcFile.name + " · " + sizeText(U.srcFile.size),
      h("button", { type: "button", class: "chip-x", "aria-label": t("up.srcRemove"), dataset: { key: "up-src-x" }, onClick: () => set({ srcFile: null, srcMode: "" }) }, icon("close"))) : null,
    U.srcMode === "link" ? h("input", {
      type: "url", name: "source-link", autocomplete: "off", inputmode: "url", "aria-label": t("up.srcLinkAria"), placeholder: t("up.srcLinkPh"),
      value: U.srcLink, dataset: { key: "up-src-url" }, onInput: (e) => set({ srcLink: e.target.value }),
    }) : null,
    h("span", { class: "up-hint" }, t("up.srcNote")),
  );
}

function rightColumn() {
  const sub = subInfo(U.sub);
  const kind = sub?.kind || "";
  const isImage = kind === "image";
  return h("div", { class: "up-right" },
    h("div", { class: "up-section" },
      stepHead(2, t("up.step2"), h("span", { class: "muted small" }, t("up.step2Note"))),
      h("div", { class: "up-two" },
        h("label", { class: "field" }, h("span", { class: "field-label" }, t("up.name")),
          h("input", { name: "display-name", autocomplete: "off", placeholder: t("up.namePh"), value: U.name, dataset: { key: "up-name" }, onInput: (e) => { U.name = e.target.value; emit(); } })),
        tagPicker({
          tags: U.tags, draft: U.tagDraft, open: U.tagMenu,
          onChange: (tags) => set({ tags }), onDraft: (v) => { U.tagDraft = v; }, onToggle: () => set({ tagMenu: !U.tagMenu }),
        }),
      ),
      h("div", { class: "up-group", role: "group", "aria-label": t("up.cat") },
        h("span", { class: "field-label" }, t("up.cat")),
        h("div", { class: "up-kinds" }, KINDS.map((k) => h("button", {
          type: "button", "aria-pressed": kind === k.key ? "true" : "false", dataset: { key: "up-kind-" + k.key },
          onClick: () => { if (kind !== k.key) set({ sub: subsOf(k.key)[0].sub, sprite: false }); },
        }, icon(k.key), k.label))),
        kind ? h("div", { class: "up-subs" }, subsOf(kind).map((s) => h("button", {
          type: "button", "aria-pressed": U.sub === s.sub ? "true" : "false", dataset: { key: "up-sub-" + s.sub },
          onClick: () => set({ sub: s.sub }),
        }, s.label))) : null,
      ),
      // ตัวละครในไฟล์นี้: แสดงเฉพาะหมวดที่เกี่ยวกับตัวละคร (ดู CHAR_FIELD ใน categories.js)
      charFieldOf(U.sub) ? charPicker({ chars: U.chars, onChange: (chars) => set({ chars }), required: charFieldOf(U.sub) === "required", keyPrefix: "up-ch" }) : null,
      h("div", { class: "up-group", role: "group", "aria-label": t("up.grades") },
        h("span", { class: "field-label" }, t("up.grades") + " ", h("span", { class: "muted" }, t("up.gradesNote", { g: gradeText(U.grades, state.grades) }))),
        h("div", { class: "up-grades" }, state.grades.map((g) => {
          const on = U.grades.includes(g);
          return h("button", {
            type: "button", "aria-pressed": on ? "true" : "false", dataset: { key: "up-grade-" + g },
            onClick: () => set({ grades: on ? U.grades.filter((x) => x !== g) : [...U.grades, g].sort((a, b) => state.grades.indexOf(a) - state.grades.indexOf(b)) }),
          }, g);
        })),
      ),
      isImage && U.info?.ext !== "gif" ? h("div", { class: "up-sprite" },
        h("label", { class: "check" },
          h("input", { type: "checkbox", checked: U.sprite, dataset: { key: "up-sprite" }, onChange: (e) => set({ sprite: e.target.checked }) }),
          t("up.sprite")),
        U.sprite ? [
          h("label", { class: "num" }, t("up.frames"), h("input", { type: "text", inputmode: "numeric", autocomplete: "off", name: "frames", value: U.frames, dataset: { key: "up-frames" }, onInput: (e) => set({ frames: e.target.value }) })),
          h("label", { class: "num" }, t("up.fps"), h("input", { type: "text", inputmode: "numeric", autocomplete: "off", name: "fps", value: U.fps, dataset: { key: "up-fps" }, onInput: (e) => set({ fps: e.target.value }) })),
        ] : null,
      ) : null,
    ),
    h("div", { class: "up-section" },
      stepHead(3, h("label", { for: "up-desc" }, t("up.step3")), h("span", { class: "pill-gold" }, t("up.descNote"))),
      h("textarea", { id: "up-desc", name: "description", rows: 2, placeholder: t("up.descPh"), dataset: { key: "up-desc" }, onInput: (e) => { U.desc = e.target.value; } }, U.desc),
      genBox(U, () => {
        set({ genOpen: !U.genOpen });
        if (U.genOpen) document.getElementById("up-gen-body")?.scrollIntoView({ block: "nearest", behavior: "smooth" }); // กางแล้วเลื่อนให้เห็นช่องที่เพิ่งเปิด
      }),
    ),
  );
}

function doneView() {
  const d = U.done;
  return h("div", { class: "up-done" },
    h("span", { class: "up-done-icon" }, icon("check")),
    h("span", { class: "up-done-title", translate: "no" }, t("up.done", { code: d.code })),
    h("span", { class: "up-path", translate: "no" }, d.path),
    h("span", { class: "up-done-text" }, t("up.doneText", { code: d.code, say: t("say." + d.sub) })),
    d.renumbered ? h("span", { class: "up-note" }, t("up.renumbered", { code: d.code })) : null,
    USE_SAMPLE ? h("span", { class: "up-hint" }, t("up.doneSample")) : null,
    h("div", { class: "up-done-actions" },
      h("button", { class: "btn btn-secondary neutral", type: "button", dataset: { key: "up-again" }, onClick: () => { U = fresh(); emit(); } }, t("up.again")),
      h("button", {
        class: "btn btn-primary", type: "button", dataset: { key: "up-back" },
        onClick: () => { const code = d.code; closeUpload({ force: true }); navigate("library", { sel: code }); },
      }, t("up.back")),
    ),
  );
}

export function uploadDialog() {
  if (!U) return null;
  const sub = subInfo(U.sub);
  const problem = fileProblem();
  const missing = [
    !U.file ? t("up.missFile") : null,
    !U.sub ? t("up.missCat") : null,
    !U.name.trim() ? t("up.missName") : null,
    charFieldOf(U.sub) === "required" && !U.chars.length ? t("up.missChar") : null,
    !spriteOk() ? t("up.missSprite") : null,
    !linkOk() ? t("up.missLink") : null,
    problem || (U.file && !slugOk()) ? t("up.missFix") : null,
  ].filter(Boolean);
  const ready = !missing.length && !U.checking && !U.sending;
  const needOri = U.info?.width && NEED_ORI.includes(U.sub) && !orientation();

  const body = U.done ? doneView() : [
    h("div", { class: "up-body", dataset: { scroll: "upload" } }, // จำตำแหน่งเลื่อนไว้ กดปุ่มแล้วหน้าต่างไม่เด้งกลับขึ้นบน
      h("div", { class: "up-left" },
        stepHead(1, t("up.step1")),
        fileBox(),
        h("span", { class: "up-accept" }, sub
          ? [h("b", null, t("up.accepts", { kind: kindLabel(sub.kind) })), " " + ACCEPT_TEXT[U.sub] + " · " + t("up.max")]
          : t("up.pickCatFirst") + " · " + t("up.limit")),
        problem ? h("div", { class: "up-problem", id: "up-problem" }, problem.text,
          problem.dup ? h("button", { class: "btn-link", type: "button", dataset: { key: "up-dup" }, onClick: () => { const c = problem.dup.code; closeUpload({ force: true }); navigate("library", { sel: c }); } }, t("up.dupSee")) : null) : null,
        needOri ? h("div", { class: "up-note", role: "note" }, t("up.oriNote", { dim: U.info.width + " × " + U.info.height })) : null,
        codeBox(),
        sourceBox(),
      ),
      rightColumn(),
    ),
    h("div", { class: "up-foot" },
      h("span", { id: "up-foot-msg", class: missing.length && U.file ? "up-missing" : "" }, missing.length && U.file ? t("up.missing", { list: missing.join(", ") }) : t("up.footer")),
      h("div", { class: "up-foot-btns" },
        h("button", { class: "btn btn-secondary neutral", type: "button", disabled: U.sending, dataset: { key: "up-cancel" }, onClick: () => closeUpload() }, t("up.cancel")),
        h("button", {
          class: "btn btn-primary", type: "button", "aria-disabled": ready ? "false" : "true", "aria-describedby": ready ? null : (problem ? "up-problem up-foot-msg" : "up-foot-msg"),
          title: ready ? null : t("up.missing", { list: missing.join(", ") }),
          dataset: { key: "up-submit" }, onClick: () => ready && submit(),
        }, U.sending ? t("up.sending") : t("up.submit")),
      ),
    ),
  ];

  return h("div", { class: "overlay", dataset: { anim: "upload" }, onMousedown: (e) => { if (e.target === e.currentTarget) closeUpload(); } },
    h("section", { class: "upload", role: "dialog", "aria-modal": "true", "aria-labelledby": "up-title" },
      h("div", { class: "up-head" },
        h("div", null, h("h2", { id: "up-title" }, t("up.title")), h("span", null, t("up.lead"))),
        h("button", { class: "d-close", type: "button", "aria-label": t("up.close"), disabled: U.sending, dataset: { key: "up-close" }, onClick: () => closeUpload() }, icon("close")),
      ),
      body,
    ),
  );
}

