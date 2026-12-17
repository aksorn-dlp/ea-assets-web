// หน้าแรก: แบนเนอร์วิธีใช้ + ตัวเลข 3 ตัว → "หมวดในคลัง" (การ์ด 5 ใบ + ดูทุกหมวด) → "ของที่ Claude ขอ" กับ "เพิ่งเข้าคลัง"

import { h, icon } from "../dom.js";
import { t, assets, requests, gradeOk, countIn, daysAgo, whenText, navigate, setUi } from "../store.js";
import { recentCard } from "../components/card.js";
import { KINDS } from "../categories.js";

export function homePage({ onAdd }) {
  const all = assets();
  const reqs = requests();
  const stdCount = all.filter((a) => a.role).length;
  // ไฟล์ที่เข้าคลังหรือแก้ไขใน 7 วันล่าสุด (นับวันนี้ด้วย) ทีมไม่ได้อัปทุกวัน นับรายสัปดาห์จึงเห็นความเคลื่อนไหวจริงกว่า
  const week = all.filter((a) => daysAgo(a.updatedAt) <= 6).length;
  // คำอธิบายตอนชี้เมาส์ บอกช่วงวันที่จริง เช่น "ไฟล์ที่เข้าคลังหรือถูกแก้ไขระหว่าง 3–9 พ.ย."
  const now = new Date();
  const range = new Intl.DateTimeFormat("th-TH-u-ca-gregory", { day: "numeric", month: "short" }).formatRange(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6), now);
  const weekTip = t("home.statWeekTip", { range });
  const recent = all.filter(gradeOk).slice().sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || "")).slice(0, 4);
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
      [[all.length, "home.statFiles"], [stdCount, "home.statStd"], [week, "home.statWeek", weekTip]].map(([n, k, tip]) =>
        h("div", { class: "stat" + (tip ? " has-tip" : ""), dataset: tip ? { tip } : null },
          h("b", null, String(n)), h("span", null, t(k)), tip ? h("span", { class: "visually-hidden" }, " (" + tip + ")") : null)),
    ),
  );

  // หมวดในคลัง: หัวข้อ + "ดูทุกหมวด ›" ชิดขวา (แบบเดียวกับ "เพิ่งเข้าคลัง … ดูทั้งหมด ›")
  // แท่งแบ่งส่วนหนา = สัดส่วนไฟล์ ภาพ · เสียง · วิดีโอ · แบรนด์ แต่ละช่องพิมพ์ชื่อหมวด จำนวน และ % ไว้บนช่อง
  // (ช่องแคบจนพิมพ์ไม่พอ ตัดเป็น … ชี้เมาส์เห็นเต็ม) · จุดสีบนการ์ด = คำอธิบายสีของแท่ง
  // การ์ด 5 ใบ ทั้งใบกดได้ = เข้าคลังสื่อพร้อมกรอง · "ดูทุกหมวด" = หน้าต่างลอยครบทุกหมวดย่อย (components/overview-dialog.js)
  const kindCounts = KINDS.map((k) => ({ ...k, n: countIn(k.key) }));
  const total = kindCounts.reduce((s, k) => s + k.n, 0);
  const pct = (n) => Math.round((n / total) * 100) + "%";
  const shareText = kindCounts.filter((k) => k.n).map((k) => t("home.shareItem", { name: k.label, n: k.n, p: pct(k.n) })).join(", ");
  const bar = h("div", { class: "cat-bar" + (total ? "" : " empty"), role: "img", "aria-label": total ? t("home.shareAria", { list: shareText }) : t("home.shareEmpty") },
    kindCounts.filter((k) => k.n).map((k) => h("span", {
      class: "cat-seg " + k.key, style: { flexGrow: String(k.n) }, dataset: { tip: t("home.shareItem", { name: k.label, n: k.n, p: pct(k.n) }) },
    }, h("span", { class: "cat-seg-label", "aria-hidden": "true" }, h("b", null, k.label), " " + k.n + " " + t("home.files") + " · " + pct(k.n)))),
  );
  const card = (key, label, sub, swatch) =>
    h("a", { class: "cat-card " + key, href: "#/library?cat=" + key, dataset: { key: "tile-" + key }, title: key === "std" ? t("home.stdNote") : null },
      h("span", { class: "type-icon " + key }, icon(key)),
      h("span", { class: "type-text" }, h("b", null, label), h("span", null, swatch ? h("i", { class: "cat-dot " + key, "aria-hidden": "true" }) : null, sub)),
    );
  const overview = h("section", { class: "cat-section", "aria-labelledby": "cat-title" },
    h("div", { class: "section-head" },
      h("h2", { id: "cat-title" }, t("home.catTitle")),
      h("button", { class: "btn-link", type: "button", dataset: { key: "home-ov" }, onClick: () => setUi({ overview: true }) }, t("home.seeAllCats")),
    ),
    bar,
    h("div", { class: "cat-overview" },
      card("std", t("cat.std"), countIn("std") + " " + t("home.stdCount"), false),
      kindCounts.map((k) => card(k.key, k.label, k.n + " " + t("home.files"), true)),
    ),
  );

  const todo = h("section", { class: "panel-box", "aria-label": t("home.todoAria") },
    h("h2", null, t("home.todo") + " ", h("span", { class: "count" }, String(reqs.length))),
    // รายการคำขอ: เลขลำดับ 1, 2, 3 … · วันที่ใช้ at ถ้ามี ไม่มีก็อ่านจากชื่อไฟล์คำขอ (2026-11-08-…) · คำขอเยอะเลื่อนดูในกล่อง
    reqs.length
      ? h("div", { class: "req-list", dataset: { scroll: "reqs" } }, reqs.map((r, i) => {
          const at = r.at || (r.id || "").match(/^\d{4}-\d{2}-\d{2}/)?.[0];
          return h("div", { class: "req-row" },
            h("span", { class: "req-num", "aria-hidden": "true" }, String(i + 1)),
            h("span", { class: "req-text" },
              h("b", null, r.what),
              h("span", null, [t("home.reqFrom") + (r.clip ? " “" + r.clip + "”" : ""), at ? whenText(at) : ""].filter(Boolean).join(" · ")),
            ),
            h("button", { class: "btn-link", type: "button", dataset: { key: "req-" + r.id }, "aria-label": t("home.upload") + " " + r.what, onClick: () => onAdd?.(r) }, t("home.upload")),
          );
        }))
      : h("p", { class: "empty-note" }, t("home.todoEmpty")),
    // ทิป "หรือสั่ง Claude Code" แสดงเฉพาะตอนไม่มีคำขอ (มีคำขอเมื่อไร กล่องเก็บที่ไว้ให้รายการคำขอทั้งหมด)
    reqs.length ? null : h("div", { class: "home-cmd" },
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
    h("div", { class: "home" }, hero, overview, h("div", { class: "home-bottom" }, todo, recentBox)),
  );
}
