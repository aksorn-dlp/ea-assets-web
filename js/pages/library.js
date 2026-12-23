// หน้าคลังสื่อ: หัวเรื่อง + จำนวน + ชิปคำค้น + เรียงตาม → แถวตัวกรอง → การ์ด (เลื่อนในกรอบ) → แผงรายละเอียดขวา

import { h, icon } from "../dom.js";
import { state, t, assets, navigate, sideOpen } from "../store.js";
import { KINDS, SUBS, subsOf, kindLabel, catMatches } from "../categories.js";
import { libraryList, baseList, activeFilterCount } from "../query.js";
import { filterRow } from "../components/filters.js";
import { libraryCard } from "../components/card.js";
import { detailPanel } from "../components/detail-panel.js";

function heading(cat) {
  if (cat === "all") return t("lib.headAll");
  if (cat === "std") return t("lib.headStd");
  const [kind, sub] = cat.split("/");
  const info = SUBS.find((s) => s.kind === kind && s.sub.endsWith("/" + sub));
  return sub ? kindLabel(kind) + " › " + (info?.label ?? sub) : kindLabel(kind);
}

export function libraryPage({ onAdd }) {
  const p = state.route.params;
  const cat = p.cat || "all";
  const all = assets();
  const items = libraryList(p);
  const extra = activeFilterCount(p);
  const hasAny = !!p.q || extra > 0 || cat !== "all";
  const sel = p.sel ? all.find((a) => a.code === p.sel) : null;
  const go = (patch) => navigate("library", { ...p, ...patch }, { replace: true });

  // แถวหมวดย่อยเหนือการ์ด (เฉพาะตอนย่อเมนูซ้าย)
  const kind = cat.split("/")[0];
  const subs = KINDS.some((k) => k.key === kind) ? subsOf(kind) : [];
  const base = baseList(p);
  const subRow = !sideOpen() && subs.length
    ? h("div", { class: "sub-row", role: "group", "aria-label": t("lib.in", { kind: kindLabel(kind) }) },
        h("span", { class: "sub-row-label" }, t("lib.in", { kind: kindLabel(kind) })),
        [["", t("cat.all")], ...subs.map((s) => [s.sub.split("/")[1], s.label])].map(([key, label]) => {
          const k = key ? kind + "/" + key : kind;
          const n = base.filter((a) => catMatches(a, k)).length;
          return h("button", {
            class: "sub-chip",
            type: "button",
            "aria-pressed": cat === k ? "true" : "false",
            dataset: { key: "subchip-" + k },
            onClick: () => go({ cat: k, sel: "" }),
          }, label, h("span", { class: "n" }, String(n)));
        }),
      )
    : null;

  const head = h("div", { class: "lib-head" },
    h("div", { class: "lib-title-row" },
      h("h1", null, heading(cat)),
      h("span", { class: "lib-count" }, hasAny ? t("lib.countOf", { n: items.length, all: all.length }) : t("lib.count", { n: all.length })),
      p.q ? h("span", { class: "q-chip" }, t("lib.searchChip", { q: p.q.trim() }),
        h("button", { type: "button", "aria-label": t("lib.removeFilter", { f: t("lib.searchChip", { q: p.q.trim() }) }), dataset: { key: "q-chip-x" }, onClick: () => go({ q: "" }) }, icon("close"))) : null,
      h("select", {
        class: "sort",
        "aria-label": t("lib.sort"),
        name: "sort",
        dataset: { key: "sort" },
        onChange: (e) => go({ sort: e.target.value }),
      }, [["new", "lib.sortNew"], ["code", "lib.sortCode"], ["name", "lib.sortName"]].map(([v, k]) =>
        h("option", { value: v, selected: (p.sort || "new") === v ? "selected" : null }, t(k)))),
    ),
    filterRow(),
    subRow,
  );

  let body;
  if (items.length) {
    body = h("div", { class: "lib-grid size-" + state.prefs.size + (state.prefs.cap ? "" : " no-cap") },
      items.map((a) => libraryCard(a, { selected: sel?.code === a.code, onPick: (x) => go({ sel: x.code }) })));
  } else {
    const title = p.q ? t("lib.emptyQ", { q: p.q.trim() }) : extra ? t("lib.emptyF") : t("lib.emptyCat");
    const text = p.q ? t("lib.emptyQText") : extra ? t("lib.emptyFText") : t("lib.emptyCatText");
    body = h("div", { class: "empty" },
      h("span", { class: "empty-icon" }, icon("empty")),
      h("b", null, title),
      h("span", null, text),
      h("div", { class: "empty-actions" },
        hasAny ? h("button", { class: "btn btn-secondary neutral small", type: "button", dataset: { key: "empty-clear" }, onClick: () => navigate("library", p.cat ? { cat: p.cat } : {}, { replace: true }) }, t("lib.clearFilters")) : null,
        h("button", { class: "btn btn-primary small", type: "button", dataset: { key: "empty-add" }, onClick: onAdd }, t("lib.addFile")),
      ),
    );
  }

  return [
    h("div", { class: "lib" },
      head,
      h("div", { class: "lib-scroll", dataset: { scroll: "lib" } }, body),
    ),
    sel ? detailPanel(sel) : null,
  ];
}

