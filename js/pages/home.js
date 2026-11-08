// หน้าแรก: แบนเนอร์วิธีใช้ + ตัวเลข 3 ตัว → ปุ่มประเภท 5 ปุ่ม → "ของที่ Claude ขอ" กับ "เพิ่งเข้าคลัง"

import { h, icon } from "../dom.js";
import { t, assets, requests, gradeOk, countIn, isNew, whenText, navigate } from "../store.js";
import { recentCard } from "../components/card.js";

const TYPES = [
  ["std", "cat.std"],
  ["image", null, "ภาพ"],
  ["audio", null, "เสียง"],
  ["video", null, "วิดีโอ"],
  ["brand", null, "แบรนด์และ CI"],
];

export function homePage({ onAdd }) {
  const all = assets();
  const reqs = requests();
  const stdCount = all.filter((a) => a.role).length;
  const today = all.filter(isNew).length;
  const recent = all.filter(gradeOk).slice().sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 4);
  const open = (a) => navigate("library", { sel: a.code });

  const hero = h("section", { class: "hero" },
    h("div", { class: "hero-text" },
      h("span", { class: "eyebrow" }, t("home.eyebrow")),
      h("h1", null, t("home.h1a"), h("br"), t("home.h1b")),
      h("p", null, t("home.lead")),
      h("div", { class: "hero-actions" },
        h("a", { class: "btn btn-primary", href: "#/library", dataset: { key: "hero-lib" } }, t("home.openLib")),
        h("button", { class: "btn btn-secondary", type: "button", dataset: { key: "hero-up" }, onClick: onAdd }, t("home.uploadReq") + " (" + reqs.length + ")"),
      ),
    ),
    h("div", { class: "stats" },
      [[all.length, "home.statFiles"], [stdCount, "home.statStd"], [today, "home.statToday"]].map(([n, k]) =>
        h("div", { class: "stat" }, h("b", null, String(n)), h("span", null, t(k)))),
    ),
  );

  const tiles = h("div", { class: "type-tiles" },
    TYPES.map(([key, labelKey, label]) => {
      const n = countIn(key);
      return h("a", { class: "type-tile", href: "#/library?cat=" + key, dataset: { key: "tile-" + key } },
        h("span", { class: "type-icon " + key }, icon(key)),
        h("span", { class: "type-text" },
          h("b", null, label ?? t(labelKey)),
          h("span", null, key === "std" ? n + " " + t("home.stdCount") : n + " " + t("home.files")),
        ),
      );
    }),
  );

  const todo = h("section", { class: "panel-box", "aria-label": t("home.todoAria") },
    h("h2", null, t("home.todo") + " ", h("span", { class: "count" }, String(reqs.length))),
    reqs.length
      ? reqs.map((r) => h("div", { class: "req-row" },
          h("span", { class: "req-num", "aria-hidden": "true" }, "1"),
          h("span", { class: "req-text" },
            h("b", null, r.what),
            h("span", null, t("home.reqFrom") + " “" + r.clip + "” · " + whenText(r.at)),
          ),
          h("button", { class: "btn-link", type: "button", dataset: { key: "req-" + r.id }, onClick: () => onAdd?.(r) }, t("home.upload")),
        ))
      : h("p", { class: "empty-note" }, t("home.todoEmpty")),
    h("div", { class: "home-cmd" },
      h("span", null, t("home.orClaude")),
      h("code", null, t("home.orClaudeCmd")),
    ),
  );

  const recentBox = h("section", { class: "recent" },
    h("div", { class: "section-head" },
      h("h2", null, t("home.recent")),
      h("a", { class: "btn-link", href: "#/library", dataset: { key: "see-all" } }, t("home.seeAll", { n: all.length })),
    ),
    recent.length
      ? h("div", { class: "recent-grid" }, recent.map((a) => recentCard(a, { onOpen: open })))
      : h("p", { class: "empty-note" }, t("home.recentEmpty")),
  );

  return h("div", { class: "page-scroll" },
    h("div", { class: "home" }, hero, tiles, h("div", { class: "home-bottom" }, todo, recentBox)),
  );
}
