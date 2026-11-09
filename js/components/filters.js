// แถวตัวกรองในหน้าคลังสื่อ: ปุ่มเมนูลงแยกกัน แต่ละปุ่มเปิดเฉพาะตัวเลือกของตัวเอง
// ไม่มีตัวเลือก "ทั้งหมด" กดตัวเลือกเดิมซ้ำเพื่อยกเลิก เลือกแล้วเมนูปิดและกรองทันที
// ปุ่มที่มีค่าเป็นสีม่วงอ่อน แสดงค่า และมีปุ่ม × ล้างเฉพาะปุ่มนั้น

import { h, icon } from "../dom.js";
import { state, t, setUi, setPref, navigate, memberName, uploaders } from "../store.js";
import { visibleFilters, charNamesFor, activeFilterCount, FILTER_KEYS } from "../query.js";

const COLORS = [["violet", "#753BBD"], ["gold", "#FFB81C"], ["green", "#2E7D5B"], ["blue", "#2F6FDB"], ["red", "#E5484D"], ["mono", "linear-gradient(135deg, #FFFFFF 50%, #1D1D1F 50%)"]];

// ตัวกรองไหนเป็นของปุ่มไหน (เลือกแล้วโฟกัสกลับที่ปุ่มนั้น คนใช้คีย์บอร์ดจะไม่หลงตำแหน่ง)
const OWNER_OF = { transp: "oth", source: "oth" };

function setParam(patch) {
  const params = { ...state.route.params, ...patch };
  delete params.sel;
  const owner = state.ui.menu || OWNER_OF[Object.keys(patch)[0]] || Object.keys(patch)[0];
  state.ui.menu = "";
  navigate("library", params, { replace: true });
  // หน้าวาดใหม่ทันทีหลัง navigate จึงหาปุ่มใหม่ได้เลย
  if (!document.activeElement || document.activeElement === document.body) {
    (document.querySelector(`[data-key="f-${owner}"]`) || document.querySelector("[data-key='clear-extra']"))?.focus();
  }
}

// ปุ่มตัวกรอง 1 ปุ่ม + เมนูของมัน
function filterButton(id, name, valueLabel, options, clearPatch) {
  const open = state.ui.menu === id;
  const on = !!valueLabel;
  return h("span", { class: "filter" + (on ? " on" : "") + (open ? " open" : "") },
    h("span", { class: "filter-pill" },
      h("button", {
        class: "filter-btn",
        type: "button",
                "aria-expanded": open ? "true" : "false",
        dataset: { key: "f-" + id },
        onClick: () => setUi({ menu: open ? "" : id }),
      }, on ? name + ": " + valueLabel : name, on ? null : icon("chevron", "icon chev")),
      on ? h("button", {
        class: "filter-x",
        type: "button",
        "aria-label": t("f.clear", { f: name }),
        title: t("f.clear", { f: name }),
        dataset: { key: "fx-" + id },
        onClick: () => setParam(clearPatch),
      }, icon("close")) : null,
    ),
    open ? h("div", { class: "menu filter-menu" + (id === "col" ? " colors" : ""), role: "group", "aria-label": name }, options) : null,
  );
}

// ตัวเลือกแบบเลือกได้ 1 ค่า (กดซ้ำ = ยกเลิก)
function radio(key, value, label, count) {
  const on = state.route.params[key] === value;
  return h("button", {
    class: "menu-opt",
    type: "button",
    "aria-pressed": on ? "true" : "false",
    dataset: { key: "o-" + key + "-" + value },
    onClick: () => setParam({ [key]: on ? "" : value }),
  },
    h("span", { class: "tick" }, on ? icon("check") : null),
    h("span", { class: "opt-label" }, label),
    count !== undefined ? h("span", { class: "opt-count" }, String(count)) : null,
  );
}

function checkbox(key, label) {
  const on = !!state.route.params[key];
  return h("button", {
    class: "menu-opt check-opt",
    type: "button",
    "aria-pressed": on ? "true" : "false",
    dataset: { key: "o-" + key },
    onClick: () => setParam({ [key]: on ? "" : "1" }),
  }, h("span", { class: "box" + (on ? " on" : "") }, on ? icon("check") : null), label);
}

export function filterRow() {
  const p = state.route.params;
  const chars = charNamesFor();
  const vis = visibleFilters(p.cat, chars.map(([n]) => n));
  const motFmts = p.mot === "static" ? ["png", "jpg", "svg"] : p.mot === "animated" ? ["gif", "sprite"] : ["png", "jpg", "svg", "gif", "sprite"];
  const FMT = { png: "PNG", jpg: "JPG", svg: "SVG", gif: "GIF", sprite: "Sprite sheet" };
  const othN = (vis.transp && p.transp ? 1 : 0) + (p.source ? 1 : 0);
  const othLabel = othN === 2 ? "" : vis.transp && p.transp ? t("f.transpShort") : p.source ? t("f.sourceShort") : "";
  const hasExtra = activeFilterCount(p) > 0;

  const buttons = [
    vis.char && filterButton("char", t("f.char"), p.char || "", chars.map(([n, c]) => radio("char", n, n, c)), { char: "" }),
    vis.mot && filterButton("mot", t("f.mot"), p.mot ? t("f." + p.mot) : "", ["static", "animated"].map((v) => radio("mot", v, t("f." + v))), { mot: "" }),
    vis.fmt && filterButton("fmt", t("f.fmt"), p.fmt ? FMT[p.fmt] : "", motFmts.map((v) => radio("fmt", v, FMT[v])), { fmt: "" }),
    vis.ori && filterButton("ori", t("f.ori"), p.ori ? t("f.oriShort." + p.ori) : "", ["landscape", "portrait"].map((v) => radio("ori", v, t("f." + v))), { ori: "" }),
    vis.col && filterButton("col", t("f.col"), p.col ? t("color." + p.col) : "",
      h("div", { class: "swatches" }, COLORS.map(([v, sw]) => {
        const on = p.col === v;
        return h("button", {
          class: "swatch-opt",
          type: "button",
          "aria-pressed": on ? "true" : "false",
          dataset: { key: "o-col-" + v },
          onClick: () => setParam({ col: on ? "" : v }),
        }, h("span", { class: "swatch", style: { background: sw } }), t("color." + v));
      })), { col: "" }),
    filterButton("src", t("f.src"), p.src ? (p.src === "team" ? t("f.srcTeamShort") : t("f.srcClaude")) : "",
      [radio("src", "team", t("f.srcTeam")), radio("src", "claude", t("f.srcClaude"))], { src: "" }),
    // คนอัป: เลือกสมาชิกแล้วเห็นทุกไฟล์ที่คนนั้นเอาเข้าคลัง (แสดงชื่อเล่นถ้าผู้ดูแลตั้งไว้)
    filterButton("by", t("f.by"), p.by ? memberName(p.by) : "", uploaders().map(([login, n]) => radio("by", login, memberName(login), n)), { by: "" }),
    vis.oth && filterButton("oth", othN === 2 ? t("f.othN", { n: 2 }) : t("f.oth"), othN === 2 ? "" : othLabel,
      [vis.transp ? checkbox("transp", t("f.transp")) : null, checkbox("source", t("f.source"))], { transp: "", source: "" }),
  ];
  // "อื่น ๆ (2)" ยังต้องแสดงเป็นสถานะเปิด
  if (othN === 2) buttons[buttons.length - 1].classList.add("on");

  return h("div", { class: "filter-row" },
    state.ui.menu && state.ui.menu !== "grade" ? h("button", { class: "menu-backdrop", type: "button", tabindex: "-1", "aria-label": t("top.closeMenu"), onClick: () => setUi({ menu: "" }) }) : null,
    buttons,
    hasExtra ? h("button", {
      class: "clear-all",
      type: "button",
      dataset: { key: "clear-extra" },
      onClick: () => setParam(Object.fromEntries(FILTER_KEYS.map((k) => [k, ""]))),
    }, t("lib.clearAll")) : null,
    h("div", { class: "view-tools" },
      h("button", {
        class: "cap-toggle",
        type: "button",
        "aria-pressed": state.prefs.cap ? "true" : "false",
        dataset: { key: "cap" },
        onClick: () => setPref("cap", !state.prefs.cap),
      }, h("span", { class: "track", "aria-hidden": "true" }, h("span", { class: "knob" })), t("lib.showName")),
      h("div", { class: "seg", role: "group", "aria-label": t("lib.sizeGroup") },
        [["s", "lib.sizeS", "sizeS"], ["m", "lib.sizeM", "sizeM"], ["l", "lib.sizeL", "sizeL"]].map(([v, k, ic]) => h("button", {
          type: "button",
          "aria-pressed": state.prefs.size === v ? "true" : "false",
          title: t("lib.cardPrefix") + t(k),
          dataset: { key: "size-" + v },
          onClick: () => setPref("size", v),
        }, icon(ic), t(k))),
      ),
    ),
  );
}

