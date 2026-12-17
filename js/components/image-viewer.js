// หน้าต่างดูภาพใหญ่กลางจอ: กดภาพในแผงรายละเอียดเพื่อเปิด
// ซูมอิสระ 5%–1000% (ลูกกลิ้งเมาส์ / ทัชแพด / แถบซูม / ปุ่ม − +) ลากเพื่อเลื่อน · การซูมอยู่ใน zoom-pan.js
// ปิดด้วย ✕ / Esc / กดพื้นหลัง · ภาพจริงโหลดจากคลัง (ใช้ที่อยู่ภาพที่โหลดไว้แล้วถ้ามี) · ไฟล์โปร่งใสวางบนลายตาราง

import { h, icon, swapLabel } from "../dom.js";
import { state, t, setUi, assets, emit, copyText } from "../store.js";
import { fileUrl, cachedUrl } from "../github.js";
import { USE_SAMPLE } from "../config.js";
import { attach, detach, zoomTo, zoomBy, fit, actualSize, currentScale, MIN_SCALE, MAX_SCALE } from "./zoom-pan.js";

const IMG_EXT = /\.(png|jpe?g|gif|svg|webp)$/i;

// ไฟล์ที่ดูเป็นภาพใหญ่ได้: ภาพทุกหมวด โลโก้ และหน้าปก ที่เป็นไฟล์ภาพเดี่ยว (ไม่ใช่โฟลเดอร์ชุดเฟรม)
export const canView = (a) => !!a && (a.kind === "image" || ["brand/logos", "brand/covers"].includes(a.sub)) && IMG_EXT.test(a.path || "");

export const openViewer = (a) => { detach(); setUi({ viewer: a.code }); };
const close = () => { detach(); setUi({ viewer: null }); };

const failed = new Set(); // ภาพที่โหลดไม่สำเร็จ (ไม่ลองซ้ำทุกครั้งที่วาดหน้าใหม่)

// แถบซูมเป็นสเกล log: ช่วงซูมเล็ก ๆ ละเอียด ช่วงใหญ่เลื่อนไม่กี่ทีก็ถึง
const RANGE = Math.log(MAX_SCALE / MIN_SCALE);
const toSlider = (s) => Math.round((Math.log(s / MIN_SCALE) / RANGE) * 1000);
const fromSlider = (n) => MIN_SCALE * Math.exp((n / 1000) * RANGE);

export function imageViewer() {
  const code = state.ui.viewer;
  if (!code) return null;
  const a = assets().find((x) => x.code === code);
  if (!canView(a)) return null;
  // โหมดข้อมูลตัวอย่าง: ลองเปิดไฟล์ path เดียวกันจากเครื่อง (ไว้ทดสอบหน้าตา) ไม่มีไฟล์ก็ขึ้น "โหลดภาพไม่ได้"
  const url = USE_SAMPLE ? (failed.has(a.path) ? "" : a.path) : cachedUrl(a.path);
  if (!url && !USE_SAMPLE && !failed.has(a.path)) {
    fileUrl(a.path).then(() => { if (state.ui.viewer === code) emit(); })
      .catch(() => { failed.add(a.path); if (state.ui.viewer === code) emit(); });
  }
  const copied = state.ui.copied === "vw-code";

  const img = url ? h("img", { src: url, alt: a.code + " " + a.name, draggable: "false", decoding: "async", onError: () => { failed.add(a.path); emit(); } }) : null;
  const pct = h("output", { class: "vw-pct", "aria-live": "off" }, Math.round(currentScale() * 100) + "%");
  const slider = h("input", {
    class: "vw-slider", type: "range", min: "0", max: "1000", step: "1", value: String(toSlider(currentScale())),
    "aria-label": t("vw.zoomLevel"), dataset: { key: "vw-slider" },
    onInput: (e) => zoomTo(fromSlider(+e.target.value)),
  });
  const tool = (key, label, content, onClick) => h("button", { class: "vw-tool", type: "button", "aria-label": label, title: label, dataset: { key } , onClick }, content);

  const stage = h("div", { class: "vw-stage" + (a.transparent ? " checker" : ""), "aria-label": t("vw.stage") },
    img || h("span", { class: "vw-msg", role: "status" }, USE_SAMPLE || failed.has(a.path) ? t("vw.failed") : t("vw.loading")));

  const dialog = h("section", { class: "viewer", role: "dialog", "aria-modal": "true", "aria-labelledby": "vw-title" },
    h("div", { class: "vw-head" },
      h("div", { class: "vw-title" },
        h("b", { id: "vw-title", translate: "no" }, a.code),
        h("span", null, a.name + (a.dimensions ? " · " + a.dimensions.replace("x", " × ") + " px" : "")),
      ),
      img ? h("div", { class: "vw-zoombar", role: "group", "aria-label": t("vw.zoomGroup") },
        tool("vw-out", t("vw.zoomOut"), "−", () => zoomBy(0.8)),
        slider,
        tool("vw-in", t("vw.zoomIn"), "+", () => zoomBy(1.25)),
        pct,
        h("button", { class: "btn-small", type: "button", dataset: { key: "vw-fit" }, onClick: fit }, t("vw.fitShort")),
        h("button", { class: "btn-small", type: "button", dataset: { key: "vw-100" }, onClick: actualSize }, "100%"),
      ) : null,
      h("button", { class: "btn-small", type: "button", dataset: { key: "vw-copy" }, onClick: () => copyText("vw-code", a.code) },
        icon(copied ? "check" : "copy"), swapLabel([t("d.copyCode"), t("copy.done")], copied ? 1 : 0)),
      h("button", { class: "d-close", type: "button", "aria-label": t("vw.close"), dataset: { key: "vw-close" }, onClick: close }, icon("close")),
    ),
    stage,
    h("span", { class: "vw-hint" }, img ? t("vw.hint") : ""),
  );

  if (img) attach({
    key: a.code, stage, img, dialog,
    onChange: (s) => { pct.textContent = Math.round(s * 100) + "%"; if (document.activeElement !== slider) slider.value = String(toSlider(s)); },
  });

  return h("div", { class: "overlay vw-overlay", dataset: { anim: "viewer" }, onMousedown: (e) => { if (e.target === e.currentTarget) close(); } }, dialog);
}
