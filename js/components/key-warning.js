// แถบสีทองบนสุดของทุกหน้า เมื่อกุญแจเหลือไม่เกิน 7 วัน
// ปุ่ม "ต่ออายุเลย" (เปิดหน้าต่ออายุ) และ "เตือนพรุ่งนี้" (ซ่อน 1 วัน)

import { h, icon } from "../dom.js";
import { t, emit, navigate, toast, daysAgo } from "../store.js";
import { keyExpiry, keyWarningSnoozed, snoozeKeyWarning } from "../github.js";
import { thaiDate } from "../pages/connect.js";

export function keyWarning() {
  const exp = keyExpiry();
  if (!exp || keyWarningSnoozed()) return null;
  const days = -daysAgo(exp.toISOString());
  if (days > 7) return null;
  return h("div", { class: "key-warn", role: "status" },
    icon("key"),
    h("span", { class: "key-warn-text" },
      h("b", null, days <= 0 ? t("kw.today") : t("kw.text", { n: days })), " " + t("kw.more", { date: thaiDate(exp) })),
    h("button", { class: "key-warn-renew", type: "button", dataset: { key: "kw-renew" }, onClick: () => navigate("renew") }, t("kw.renew")),
    h("button", { class: "key-warn-snooze", type: "button", dataset: { key: "kw-snooze" }, onClick: () => { snoozeKeyWarning(); toast(t("kw.snoozed")); emit(); } }, t("kw.snooze")),
  );
}
