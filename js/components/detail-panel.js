// แผงรายละเอียดด้านขวาในหน้าคลังสื่อ
// รหัสตัวใหญ่ 30px + ปุ่มหลัก "คัดลอกรหัส" → ชื่อและ path → กล่องประโยคสำหรับแชต → คำอธิบายและแท็ก
// → ไฟล์แก้ไข → ไฟล์อื่นของตัวละคร → ดาวน์โหลด / เปิดใน GitHub / คัดลอกที่อยู่ → ข้อมูลการเจน → ข้อมูลไฟล์ → ลบ

import { h, icon, swapLabel } from "../dom.js";
import { state, t, emit, assets, copyText, setUi, navigate, sizeText, durationText, whenText, roleName, saving, memberName, charsOf, webLink } from "../store.js";
import { githubUrl } from "../github.js";
import { saveDescription } from "../actions.js";
import { toggleAudio, audioPlaying, audioPos, audioTrack, videoEl, downloadFile } from "./media.js";
import { tagPicker, withDraft } from "./tag-picker.js";
import { charPicker } from "./char-picker.js";
import { subInfo, kindLabel, charFieldOf } from "../categories.js";
import { thumb } from "./thumb.js";
import { gradeText } from "./card.js";
import { askTrash } from "./confirm.js";
import { genInfo } from "./gen-info.js";
import { canView, openViewer } from "./image-viewer.js";

// ค่าที่กำลังแก้ในกล่อง "แก้คำอธิบาย" แยกตามรหัสไฟล์ (กดไปดูไฟล์อื่นแล้วกลับมา สิ่งที่พิมพ์ค้างไว้ยังอยู่ ไม่หายเงียบ ๆ)
const drafts = new Map();
let draft = null; // ของไฟล์ที่เปิดอยู่ตอนนี้
const snap = (d) => JSON.stringify([d.name, d.usage, d.tags, d.chars, d.mood, d.tagDraft.trim()]);
const dirty = (d) => !!d && snap(d) !== d.orig;

// Esc ระหว่างแก้คำอธิบาย: ยกเลิกการแก้ (ถามก่อนถ้าพิมพ์อะไรไว้) ไม่ปิดทั้งแผง · คืนค่า true = จัดการแล้ว
export function cancelEdit() {
  if (!draft || state.route.view !== "library" || state.route.params.sel !== draft.code) return false; // กล่องแก้ไม่ได้อยู่บนจอ
  if (dirty(draft) && !confirm(t("d.discardEdit"))) return true;
  drafts.delete(draft.code);
  draft = null;
  emit();
  document.querySelector("[data-key='d-edit']")?.focus();
  return true;
}

function editBox(a) {
  const d = draft;
  const savedKey = "saved-" + a.code;
  const save = async () => {
    const ok = await saving(() => saveDescription(a, {
      name: d.name.trim() || a.name, usage: d.usage.trim() || null, tags: withDraft(d.tags, d.tagDraft), characters: d.chars.slice(), character: d.chars[0] || null, mood: d.mood.trim() || null,
    }), t("d.editSaved") + " · " + t("save.later"));
    if (ok) { drafts.delete(d.code); draft = null; state.ui.copied = savedKey; emit(); }
  };
  const field = (key, label, multiline) => h("label", { class: "field" }, h("span", { class: "field-label" }, label),
    multiline
      ? h("textarea", { name: key, rows: 3, dataset: { key: "de-" + key }, onInput: (e) => { d[key] = e.target.value; } }, d[key])
      : h("input", { name: key, autocomplete: "off", value: d[key], dataset: { key: "de-" + key }, onInput: (e) => { d[key] = e.target.value; } }));
  return h("section", { class: "d-box d-edit", "aria-label": t("d.editTitle") },
    h("b", null, t("d.editTitle")),
    field("name", t("d.editName")),
    field("usage", t("d.editUsage"), true),
    tagPicker({ tags: d.tags, draft: d.tagDraft, open: d.tagMenu, onChange: (tags) => { d.tags = tags; emit(); }, onDraft: (v) => { d.tagDraft = v; }, onToggle: () => { d.tagMenu = !d.tagMenu; emit(); }, idPrefix: "de" }),
    // ช่องตัวละคร: เฉพาะหมวดที่เกี่ยวกับตัวละคร หรือไฟล์เก่าที่เคยผูกตัวละครไว้ (จะได้เอาออกได้)
    charFieldOf(a.sub) || charsOf(a).length ? charPicker({ chars: d.chars, onChange: (chars) => { d.chars = chars; emit(); }, required: charFieldOf(a.sub) === "required", keyPrefix: "de-ch" }) : null,
    field("mood", t("d.editMood")),
    charFieldOf(a.sub) === "required" && !d.chars.length ? h("span", { class: "d-edit-need" }, t("d.needChar")) : null,
    h("span", { class: "muted small" }, t("d.editNote")),
    h("div", { class: "d-edit-btns" },
      h("button", { class: "btn btn-secondary neutral small", type: "button", dataset: { key: "de-cancel" }, onClick: () => cancelEdit() }, t("d.editCancel")),
      h("button", { class: "btn btn-primary small", type: "button", disabled: !!state.ui.saving || (charFieldOf(a.sub) === "required" && !d.chars.length), dataset: { key: "de-save" }, onClick: save }, swapLabel([t("d.editSave"), t("d.editSaving")], state.ui.saving ? 1 : 0)),
    ),
  );
}

const row = (label, value) => h("div", { class: "d-row" }, h("span", { class: "d-k" }, label), h("span", { class: "d-v" }, value));

export function detailPanel(a, { blobUrl } = {}) {
  const sub = subInfo(a.sub);
  const copiedCode = state.ui.copied === "cur-code";
  const copiedSay = state.ui.copied === "cur-say";
  const copiedPath = state.ui.copied === "path";
  const sayText = "ใช้ " + a.code + " " + t("say." + a.sub);
  const playable = !!a.duration && a.sub !== "brand/templates";
  const hasSource = !!(a.sourceFile || a.sourceLink);
  // ไฟล์อื่นของตัวละครเดียวกัน (ตัวละครแรกของไฟล์นี้) ทุกหมวด
  const chars = charsOf(a);
  const mainChar = chars[0] || "";
  const sibs = mainChar ? assets().filter((x) => x.code !== a.code && charsOf(x).includes(mainChar)) : [];
  const infoOpen = state.ui.infoOpen;
  const close = () => { const p = { ...state.route.params }; delete p.sel; navigate("library", p, { replace: true }); };
  const pick = (x) => navigate("library", { ...state.route.params, sel: x.code }, { replace: true });
  const codeEl = h("span", { class: "d-code", translate: "no", dataset: { select: "d-code" } }, a.code);
  const pathEl = h("span", { class: "d-path", translate: "no", dataset: { select: "d-path" } }, a.path);
  const fmt = a.format === "FOLDER" ? "โฟลเดอร์" : a.format;
  const isVideo = /\.(mp4|webm|mov)$/i.test(a.path);
  const isFolderAsset = a.format === "FOLDER" || a.format === "FRAMES";
  draft = drafts.get(a.code) || null;
  const editing = !!draft;

  const motionText = a.kind !== "image" ? "" : a.motion === "animated"
    ? (a.frames ? t("d.sprite", { n: a.frames.n, fps: a.frames.fps, w: a.frames.w, h: a.frames.h }) : t("d.gif"))
    : t("d.static");

  // ใครเอาไฟล์นี้เข้าคลัง: แสดงใต้ชื่อไฟล์ให้เห็นทันที (ชื่อเล่นจาก tags.json → members ถ้าตั้งไว้)
  const byName = memberName(a.uploadedBy);
  const from = a.source === "team-upload" || !a.source
    ? t("d.fromTeam", { by: byName })
    : t("d.fromClaude", { clip: a.createdForClip ? " “" + a.createdForClip + "”" : "" }) + (a.source === "magnific" ? " สร้างด้วย Magnific" : "") + (a.uploadedBy ? t("d.sentBy", { by: byName }) : "");
  const dimText = [a.dimensions ? a.dimensions.replace("x", " × ") + " px" : "", a.transparent ? t("d.transparent") : ""].filter(Boolean).join(", ");
  const rows = [
    a.role ? [t("d.rowStd"), t("d.rowStdVal", { role: roleName(a.role) })] : null,
    [t("d.rowFmt"), fmt],
    [t("d.rowSize"), sizeText(a.bytes) || "—"],
    dimText ? [t("d.rowDim"), dimText] : null,
    a.duration ? [t("d.rowDur"), durationText(a.duration)] : null,
    [t("d.rowUpdated"), whenText(a.updatedAt)],
  ].filter(Boolean);
  const summary = [fmt, sizeText(a.bytes), a.duration ? durationText(a.duration) : "", whenText(a.updatedAt)].filter(Boolean).join(" · ");

  // กรอบนอก (มุมโค้ง) ไม่เลื่อน · ข้างในเลื่อนเอง แถบเลื่อนจะได้อยู่ในกรอบ ไม่ล้นมุมโค้ง
  return h("aside", { class: "detail", "aria-label": t("d.aria"), dataset: { anim: "detail" } }, h("div", { class: "d-scroll", dataset: { scroll: "detail" } },
    h("div", { class: "d-top" },
      h("span", { class: "d-kind " + a.kind }, kindLabel(a.kind) + " / " + (sub?.label ?? "")),
      h("button", { class: "d-close", type: "button", "aria-label": t("d.close"), dataset: { key: "d-close" }, onClick: close }, icon("close")),
    ),
    h("div", { class: "d-stage" + (isVideo ? " video" : "") }, isVideo ? videoEl(a.path, a.transparent, a.code + " " + a.name, a.thumb)
      : canView(a)
        // กดภาพ = เปิดดูภาพใหญ่กลางจอ
        ? h("button", { class: "d-stage-frame d-zoom", type: "button", "aria-label": t("vw.open", { code: a.code }), dataset: { key: "d-zoom" }, onClick: () => openViewer(a) },
            thumb(a, { blobUrl }), h("span", { class: "d-zoom-tag", "aria-hidden": "true" }, icon("expand"), t("vw.openShort")))
        : h("div", { class: "d-stage-frame" }, thumb(a, { blobUrl }))),
    a.kind === "audio" ? h("div", { class: "d-player" },
      h("button", { class: "d-play" + (audioPlaying(a.path) ? " playing" : ""), type: "button", "aria-label": audioPlaying(a.path) ? t("d.pause") : t("d.play"), dataset: { key: "d-play" }, onClick: () => toggleAudio(a.path) }, icon("play"), icon("pause")),
      audioTrack(a.path, a.duration || 0),
      h("span", { class: "d-time" }, audioPos(a.path, a.duration || 0).text),
    ) : null,
    h("div", { class: "d-code-row" },
      h("div", { class: "d-code-box" }, h("span", { class: "d-label" }, t("d.code")), codeEl),
      h("button", {
        class: "btn btn-primary d-copy",
        type: "button",
        dataset: { key: "d-copy" },
        onClick: () => copyText("cur-code", a.code, "d-code"),
      }, icon(copiedCode ? "check" : "copy"), swapLabel([t("d.copyCode"), t("copy.done")], copiedCode ? 1 : 0)),
    ),
    h("div", { class: "d-title" }, h("h2", null, a.name), pathEl,
      h("span", { class: "d-by", title: a.uploadedBy ? t("d.byAccount", { login: a.uploadedBy }) : null }, icon("user"), from),
    ),
    h("div", { class: "d-say" },
      h("span", { class: "d-say-head" }, t("d.sayHead")),
      h("span", { class: "d-say-text", dataset: { select: "d-say" } }, sayText),
      h("span", { class: "d-say-note" }, t("d.sayNote", { fmt })),
      h("button", { class: "btn-small", type: "button", dataset: { key: "d-say" }, onClick: () => copyText("cur-say", sayText, "d-say") }, swapLabel([t("d.copySay"), t("copy.done")], copiedSay ? 1 : 0)),
    ),
    editing ? editBox(a) : h("section", { class: "d-box", "aria-label": "รายละเอียด" },
      h("div", { class: "d-rows" },
        row(t("d.desc"), a.usage || "—"),
        row(t("d.tags"), a.tags?.length ? a.tags.join(", ") : "—"),
        chars.length ? row(t("ch.label"), chars.join(", ")) : null,
        row(t("d.grades"), gradeText(a.grades, state.grades)),
        a.kind === "image" ? row(t("d.image"), motionText) : null,
        a.orientation ? row(t("d.ori"), a.orientation === "portrait" ? t("d.oriPort") : t("d.oriLand")) : null,
        a.role ? row(t("d.std"), roleName(a.role)) : null,
      ),
      h("button", { class: "btn-small accent", type: "button", dataset: { key: "d-edit" }, onClick: () => {
        const d = { code: a.code, name: a.name, usage: a.usage || "", tags: [...(a.tags || [])], chars: [...charsOf(a)], mood: a.mood || "", tagDraft: "", tagMenu: false };
        d.orig = snap(d);
        drafts.set(a.code, d);
        emit();
      } }, a.usage ? t("d.editDesc") : t("d.addDesc")),
    ),
    hasSource ? h("div", { class: "d-source" },
      h("span", { class: "d-source-type", translate: "no" }, (a.sourceType || "").toUpperCase()),
      h("span", { class: "d-source-text" },
        h("b", null, t("d.sourceHead")),
        h("span", null, a.sourceLink ? t("d.sourceInDrive") : t("d.sourceInRepo", { size: sizeText(a.sourceBytes) })),
      ),
      a.sourceLink
        ? h("a", { class: "btn-small accent", href: webLink(a.sourceLink) || null, target: "_blank", rel: "noopener noreferrer" }, t("d.openLink"))
        : h("button", { class: "btn-small accent", type: "button", dataset: { key: "d-src-dl" }, onClick: () => downloadFile(a.path.split("/").slice(0, -1).join("/") + "/" + a.sourceFile, a.sourceFile) }, t("d.download")),
    ) : null,
    sibs.length ? h("div", { class: "d-sibs" },
      h("div", { class: "d-sibs-head" },
        h("span", null, t("d.others", { name: mainChar })),
        h("button", { class: "btn-link", type: "button", dataset: { key: "d-seeall" }, onClick: () => navigate("library", { char: mainChar }) }, t("d.seeAll", { name: mainChar })),
      ),
      h("div", { class: "d-sib-list" }, sibs.map((x) => h("button", { class: "sib", type: "button", dataset: { key: "sib-" + x.code }, onClick: () => pick(x) }, x.code + " · " + x.name))),
    ) : null,
    h("div", { class: "d-actions" },
      h("button", { class: "d-action", type: "button", dataset: { key: "d-dl" }, disabled: isFolderAsset, onClick: () => downloadFile(a.path, a.file) }, icon("download"), t("d.download")),
      h("a", { class: "d-action", href: githubUrl(a.path), target: "_blank", rel: "noopener noreferrer" }, icon("external"), t("d.openGithub")),
      h("button", { class: "d-action", type: "button", dataset: { key: "d-path" }, onClick: () => copyText("path", a.path, "d-path") }, icon(copiedPath ? "check" : "copy"), swapLabel([t("d.copyPath"), t("copy.done")], copiedPath ? 1 : 0)),
    ),
    genInfo(a),
    h("div", { class: "d-info" },
      h("button", {
        class: "d-info-btn",
        type: "button",
        "aria-expanded": infoOpen ? "true" : "false",
        dataset: { key: "d-info" },
        onClick: () => setUi({ infoOpen: !infoOpen }),
      }, h("span", { class: "d-info-text" }, h("b", null, t("d.info")), h("span", null, summary)), icon("chevron", "icon chev" + (infoOpen ? " up" : ""))),
      infoOpen ? h("div", { class: "d-info-rows" }, rows.map(([k, v]) => h("div", { class: "d-row" }, h("span", { class: "d-k wide" }, k), h("span", { class: "d-v" }, v)))) : null,
    ),
    h("button", { class: "d-delete", type: "button", dataset: { key: "d-delete" }, onClick: () => askTrash(a) }, icon("trash"), t("d.delete")),
  ));
}
