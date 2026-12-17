// หน้าต่างดูภาพใหญ่กลางจอ: กดภาพในแผงรายละเอียดเพื่อเปิด
// พอดีจอ ↔ ขนาดจริง 100% (กดภาพหรือปุ่ม) · ขนาดจริงเลื่อนดูได้ · ไฟล์โปร่งใสวางบนลายตาราง
// ปิดด้วย ✕ / Esc / กดพื้นหลัง · ภาพจริงโหลดจากคลัง (ใช้ที่อยู่ภาพที่โหลดไว้แล้วถ้ามี)

import { h, icon, swapLabel } from "../dom.js";
import { state, t, setUi, assets, emit, copyText } from "../store.js";
import { fileUrl, cachedUrl } from "../github.js";
import { USE_SAMPLE } from "../config.js";

const IMG_EXT = /\.(png|jpe?g|gif|svg|webp)$/i;

// ไฟล์ที่ดูเป็นภาพใหญ่ได้: ภาพทุกหมวด โลโก้ และหน้าปก ที่เป็นไฟล์ภาพเดี่ยว (ไม่ใช่โฟลเดอร์ชุดเฟรม)
export const canView = (a) => !!a && (a.kind === "image" || ["brand/logos", "brand/covers"].includes(a.sub)) && IMG_EXT.test(a.path || "");

export const openViewer = (a) => setUi({ viewer: a.code, viewerZoom: false });
const close = () => setUi({ viewer: null, viewerZoom: false });

const failed = new Set(); // ภาพที่โหลดไม่สำเร็จ (ไม่ลองซ้ำทุกครั้งที่วาดหน้าใหม่)

export function imageViewer() {
  const code = state.ui.viewer;
  if (!code) return null;
  const a = assets().find((x) => x.code === code);
  if (!canView(a)) return null;
  const zoom = !!state.ui.viewerZoom;
  // โหมดข้อมูลตัวอย่าง: ลองเปิดไฟล์ path เดียวกันจากเครื่อง (ไว้ทดสอบหน้าตา) ไม่มีไฟล์ก็ขึ้น "โหลดภาพไม่ได้"
  const url = USE_SAMPLE ? (failed.has(a.path) ? "" : a.path) : cachedUrl(a.path);
  if (!url && !USE_SAMPLE && !failed.has(a.path)) {
    fileUrl(a.path).then(() => { if (state.ui.viewer === code) emit(); })
      .catch(() => { failed.add(a.path); if (state.ui.viewer === code) emit(); });
  }
  const copied = state.ui.copied === "vw-code";
  const toggle = () => setUi({ viewerZoom: !zoom });

  const body = url
    ? h("button", {
        class: "vw-img-btn", type: "button", "aria-label": zoom ? t("vw.fit") : t("vw.actual"), dataset: { key: "vw-img" }, onClick: toggle,
      }, h("img", { src: url, alt: a.code + " " + a.name, decoding: "async", onError: () => { failed.add(a.path); emit(); } }))
    : h("span", { class: "vw-msg", role: "status" }, USE_SAMPLE || failed.has(a.path) ? t("vw.failed") : t("vw.loading"));

  return h("div", { class: "overlay vw-overlay", dataset: { anim: "viewer" }, onMousedown: (e) => { if (e.target === e.currentTarget) close(); } },
    h("section", { class: "viewer", role: "dialog", "aria-modal": "true", "aria-labelledby": "vw-title" },
      h("div", { class: "vw-head" },
        h("div", { class: "vw-title" },
          h("b", { id: "vw-title", translate: "no" }, a.code),
          h("span", null, a.name + (a.dimensions ? " · " + a.dimensions.replace("x", " × ") + " px" : "")),
        ),
        h("button", { class: "btn-small", type: "button", dataset: { key: "vw-copy" }, onClick: () => copyText("vw-code", a.code) },
          icon(copied ? "check" : "copy"), swapLabel([t("d.copyCode"), t("copy.done")], copied ? 1 : 0)),
        url ? h("button", { class: "btn-small", type: "button", "aria-pressed": zoom ? "true" : "false", dataset: { key: "vw-zoom" }, onClick: toggle },
          swapLabel([t("vw.actualShort"), t("vw.fitShort")], zoom ? 1 : 0)) : null,
        h("button", { class: "d-close", type: "button", "aria-label": t("vw.close"), dataset: { key: "vw-close" }, onClick: close }, icon("close")),
      ),
      h("div", { class: "vw-stage" + (zoom ? " zoom" : "") + (a.transparent ? " checker" : ""), dataset: { scroll: "viewer" }, onMousedown: (e) => { if (e.target === e.currentTarget && !zoom) close(); } }, body),
      h("span", { class: "vw-hint" }, url ? (zoom ? t("vw.hintZoom") : t("vw.hintFit")) : ""),
    ),
  );
}
