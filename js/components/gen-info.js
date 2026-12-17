// ส่วน "ข้อมูลการเจน" ในแผงรายละเอียด (พับ/กางได้ แบบเดียวกับ "ข้อมูลไฟล์และประวัติ")
// มาจากช่อง generation ใน .meta.json ที่สกิลทำคลิปกรอกตอนเก็บเข้าคลัง
// ชิ้นที่ไม่มี generation → ไม่แสดงส่วนนี้ · ช่องที่เป็น null → "ไม่มีข้อมูล"
// ไฟล์ที่ทีมเพิ่มเองบนเว็บ (source = team-upload) กรอกแค่ เครื่องมือ โมเดล prompt → ซ่อนแถวที่ว่าง

import { h, icon, swapLabel } from "../dom.js";
import { state, t, copyText, setUi, navigate, assets } from "../store.js";

const has = (v) => v !== null && v !== undefined && v !== "";
const val = (v) => (has(v) ? String(v) : t("g.none"));
const row = (label, value) => h("div", { class: "d-row" }, h("span", { class: "d-k wide" }, label), h("span", { class: "d-v" }, value));

// ref ที่มีรหัสคลัง → ปุ่มไปที่ชิ้นนั้น · ref นอกคลัง → ชื่อไฟล์ + sha256 8 ตัวแรก
function refItem(r, i) {
  const role = has(r?.role) ? r.role : t("g.none");
  if (has(r?.code)) {
    const code = String(r.code);
    const inLib = assets().some((x) => x.code === code);
    return h("li", { class: "g-ref" },
      h("span", { class: "g-ref-role" }, role),
      inLib
        ? h("button", { class: "btn-link", type: "button", translate: "no", dataset: { key: "g-ref-" + i }, onClick: () => navigate("library", { ...state.route.params, sel: code }, { replace: true }) }, code)
        : h("span", { translate: "no" }, code + " " + t("g.refMissing")),
    );
  }
  return h("li", { class: "g-ref" },
    h("span", { class: "g-ref-role" }, role),
    h("span", { class: "g-ref-file", translate: "no" }, val(r?.file)),
    has(r?.sha256) ? h("span", { class: "g-ref-sha", translate: "no" }, String(r.sha256).slice(0, 8)) : null,
  );
}

export function genInfo(a) {
  const g = a.generation;
  if (!g || typeof g !== "object") return null;
  const open = !!state.ui.genOpen;
  const s = g.settings && typeof g.settings === "object" ? g.settings : {};
  const refs = Array.isArray(g.refs) ? g.refs : [];
  const copied = state.ui.copied === "gen-prompt";
  const summary = [g.tool, g.model].filter(has).join(" · ") || t("g.none");
  const compact = a.source === "team-upload";
  const opt = (v, r) => (compact && !has(v) ? null : r); // แถวที่ซ่อนได้เมื่อว่าง (เฉพาะไฟล์ที่ทีมกรอกเอง)

  return h("div", { class: "d-info g-info" },
    h("button", {
      class: "d-info-btn",
      type: "button",
      "aria-expanded": open ? "true" : "false",
      dataset: { key: "g-info" },
      onClick: () => setUi({ genOpen: !open }),
    }, h("span", { class: "d-info-text" }, h("b", null, t("g.head")), h("span", null, summary)), icon("chevron", "icon chev" + (open ? " up" : ""))),
    open ? h("div", { class: "d-info-rows" },
      row(t("g.tool"), [g.tool, g.model].some(has) ? [val(g.tool), " · ", val(g.model)] : t("g.none")),
      h("div", { class: "g-prompt" },
        h("div", { class: "g-prompt-head" },
          h("span", { class: "d-k" }, t("g.prompt")),
          has(a.prompt) ? h("button", { class: "btn-small", type: "button", dataset: { key: "g-copy-prompt" }, onClick: () => copyText("gen-prompt", a.prompt, "g-prompt") },
            icon(copied ? "check" : "copy"), swapLabel([t("g.copyPrompt"), t("copy.done")], copied ? 1 : 0)) : null,
        ),
        h("p", { class: "g-prompt-text", dataset: { select: "g-prompt" } }, val(a.prompt)),
      ),
      has(g.negativePrompt) ? h("div", { class: "g-prompt" },
        h("div", { class: "g-prompt-head" }, h("span", { class: "d-k" }, t("g.negative"))),
        h("p", { class: "g-prompt-text" }, String(g.negativePrompt)),
      ) : null,
      opt(refs.length ? 1 : null, row(t("g.refs"), refs.length ? h("ul", { class: "g-refs" }, refs.map(refItem)) : t("g.none"))),
      opt(s.aspect, row(t("g.aspect"), val(s.aspect))),
      opt(s.resolution, row(t("g.resolution"), val(s.resolution))),
      opt(s.seed, row(t("g.seed"), val(s.seed))),
      opt(s.creationId, row(t("g.creationId"), h("span", { translate: "no", class: "g-mono" }, val(s.creationId)))),
      opt(g.style, row(t("g.style"), val(g.style))),
      opt(g.credits, row(t("g.credits"), val(g.credits))),
      opt(g.attempts, row(t("g.attempts"), val(g.attempts))),
      opt(g.generatedAt, row(t("g.date"), val(g.generatedAt))),
    ) : null,
  );
}
