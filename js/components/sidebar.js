// เมนูซ้าย (ทุกหน้า พับได้): โลโก้ · เพิ่มไฟล์ · หน้าแรก/คลังสื่อ/ใช้กับ Claude · หมวดในคลัง
// · ล่างสุด: จัดการคลัง (เฉพาะผู้ดูแล) ถังขยะ ซิงก์ โหมดมืด

import { h, icon } from "../dom.js";
import { state, t, setPref, countIn, trashItems, newTags, navigate, isDark, toggleTheme } from "../store.js";
import { KINDS, subsOf } from "../categories.js";

const NAV = [["home", "side.home"], ["library", "side.library"], ["claude", "side.claude"]];
const CATS = [["all", "cat.all"], ["std", "cat.std"], ...KINDS.map((k) => [k.key, null, k.label])];
const CAT_COLOR = { all: "var(--ink-2)", std: "var(--cat-std)", image: "var(--accent)", audio: "var(--cat-audio)", video: "var(--cat-video)", brand: "var(--ink)" };

export function sidebar({ onAdd, onSync }) {
  const { view, params } = state.route;
  const open = state.prefs.side;
  const cat = params.cat || "all";
  const kindSel = cat.split("/")[0];
  const pend = newTags().length;
  const adminView = view === "admin-tags" || view === "admin-std";

  const navItem = ([key, label]) => h("a", {
    class: "side-item nav",
    href: "#/" + key,
    title: t(label),
    "aria-current": view === key ? "page" : null,
    dataset: { key: "nav-" + key },
  }, icon(key), h("span", { class: "side-label" }, t(label)));

  const catItem = ([key, labelKey, label]) => {
    const on = view === "library" && kindSel === key;
    const name = label ?? t(labelKey);
    const subs = subsOf(key);
    const btn = h("button", {
      class: "side-item cat",
      type: "button",
      title: name,
      "aria-pressed": on ? "true" : "false",
      dataset: { key: "cat-" + key },
      onClick: () => navigate("library", { ...keepFilters(params), cat: key !== "all" && cat === key ? "all" : key }),
    },
      h("span", { style: { color: CAT_COLOR[key], display: "flex" } }, icon(key === "all" ? "all" : key)),
      h("span", { class: "side-label" }, name),
      h("span", { class: "side-count" }, String(countIn(key))),
    );
    if (!(on && open && subs.length)) return btn;
    return [btn, h("div", { class: "side-subs", role: "group", "aria-label": name },
      subs.map((s) => {
        const key2 = key + "/" + s.sub.split("/")[1];
        const son = cat === key2;
        return h("button", {
          class: "side-sub",
          type: "button",
          "aria-pressed": son ? "true" : "false",
          dataset: { key: "sub-" + key2 },
          onClick: () => navigate("library", { ...keepFilters(params), cat: son ? key : key2 }),
        }, h("span", { class: "side-label" }, s.label), h("span", { class: "side-count" }, String(countIn(key2))));
      }),
    )];
  };

  const dark = isDark();
  return h("aside", { class: "sidebar", "aria-label": "เมนูหลัก" },
    h("div", { class: "side-top" },
      h("img", { class: "brand-mark", src: "assets/logo.svg", alt: open ? "" : t("site.brand") + " " + t("site.brandSub"), width: 42, height: 42 }),
      h("span", { class: "brand-name", translate: "no" }, h("b", null, t("site.brand")), h("span", null, t("site.brandSub"))),
      h("button", {
        class: "side-toggle",
        type: "button",
        "aria-label": open ? t("side.collapse") : t("side.expand"),
        title: open ? t("side.collapse") : t("side.expand"),
        "aria-expanded": open ? "true" : "false",
        dataset: { key: "side-toggle" },
        onClick: () => setPref("side", !open),
      }, icon("sidebar")),
    ),
    h("button", { class: "btn-add-side", type: "button", title: t("side.add"), dataset: { key: "side-add" }, onClick: onAdd },
      icon("plus"), h("span", { class: "side-label" }, t("side.add"))),
    h("nav", { class: "side-middle", "aria-label": "หน้าและหมวด" },
      NAV.map(navItem),
      h("div", { class: "side-divider" }),
      h("span", { class: "side-heading" }, t("side.cats")),
      CATS.map(catItem),
    ),
    h("div", { class: "side-bottom" },
      state.isAdmin ? h("a", {
        class: "side-item tool",
        href: "#/admin-tags",
        title: t("side.adminTitle"),
        "aria-current": adminView ? "page" : null,
        dataset: { key: "nav-admin" },
      }, icon("gear"), h("span", { class: "side-label" }, t("side.admin")),
        pend ? h("span", { class: "side-badge side-count", title: t("side.pendTitle") }, String(pend)) : null) : null,
      h("a", {
        class: "side-item tool",
        href: "#/trash",
        title: t("side.trash"),
        "aria-current": view === "trash" ? "page" : null,
        dataset: { key: "nav-trash" },
      }, icon("trash"), h("span", { class: "side-label" }, t("side.trash")), h("span", { class: "side-count" }, String(trashItems().length))),
      h("button", { class: "side-item tool", type: "button", title: t("side.syncTitle"), dataset: { key: "sync" }, onClick: onSync },
        icon("sync"), h("span", { class: "side-label", "aria-live": "polite" }, state.ui.syncing ? t("side.syncing") : t("side.synced"))),
      h("button", {
        class: "side-item tool",
        type: "button",
        title: dark ? t("side.toLight") : t("side.toDark"),
        "aria-label": dark ? t("side.toLight") : t("side.toDark"),
        dataset: { key: "theme" },
        onClick: toggleTheme,
      }, icon(dark ? "sun" : "moon"), h("span", { class: "side-label" }, dark ? t("side.light") : t("side.dark"))),
    ),
  );
}

// เปลี่ยนหมวดแล้วยังเก็บคำค้นไว้
function keepFilters(params) {
  const { q } = params;
  return q ? { q } : {};
}
