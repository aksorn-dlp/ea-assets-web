// กฎค้นหาและกรองในหน้าคลังสื่อ (ใช้ร่วมกับตัวเลขบนเมนูและปุ่มตัวกรอง)

import { assets, gradeOk, memberName, characterList, charsOf } from "./store.js";
import { catMatches } from "./categories.js";

// ค่าตัวกรองทั้งหมดอยู่ใน URL: #/library?cat=image&char=Lucas,Emma&mot=animated
export const FILTER_KEYS = ["src", "by", "ori", "mot", "fmt", "char", "transp", "source"];

// ตัวละครเลือกได้หลายตัว เก็บใน URL คั่นด้วยจุลภาค (char=Yuki,Emma) · เห็นไฟล์ที่มีตัวละครใดตัวหนึ่งที่เลือก
export const charsParam = (p) => (p.char || "").split(",").map((s) => s.trim()).filter(Boolean);

// ตัวกรองไหนใช้กับหมวดไหนได้ (ตัวที่ซ่อนจะไม่ถูกใช้กรอง)
export function visibleFilters(cat, charNames) {
  const [kind, sub] = (cat || "all").split("/");
  return {
    // ตัวละครกรองได้ทุกหมวด (ภาพ เสียงพากย์ วิดีโอ …) เลือกตัวละครแล้วเห็นของทุกชิ้นที่ผูกกับตัวละครนั้น
    char: charNames.length > 0,
    mot: kind === "image",
    fmt: kind === "image",
    ori: kind !== "audio" && !["characters", "illustrations", "logos", "fonts", "colors"].includes(sub),
    src: true,
    by: true,
    oth: true,
    transp: kind !== "audio" && kind !== "brand",
  };
}

export function formatKey(a) {
  if (a.frames) return "sprite";
  const f = (a.format || "").toLowerCase();
  return f === "jpeg" ? "jpg" : f;
}

// ค้นด้วยรหัสไม่สนตัวพิมพ์ เว้นวรรค ขีด และเลข 0 นำหน้า: BG 001 = bg001 = BG-1 = bg1
// พิมพ์แค่ตัวย่อ เช่น BG ได้ทุกไฟล์ในหมวดนั้น
export function matchesQuery(a, raw) {
  const q = (raw || "").trim().toLowerCase();
  if (!q) return true;
  const [prefix, num] = a.code.toLowerCase().split(" ");
  const exact = q.match(/^([a-z]+)[\s\-_]*0*(\d+)$/);
  if (exact) return prefix === exact[1] && Number(num) === Number(exact[2]);
  const key = q.replace(/[\s\-_]+/g, "");
  if (/^[a-z]+$/.test(key) && prefix === key) return true;
  const hay = [a.code, a.name, a.file, (a.tags || []).join(" "), a.sub, a.usage, a.role, charsOf(a).join(" "), a.word, a.uploadedBy, a.uploadedBy && memberName(a.uploadedBy)]
    .filter(Boolean).join(" ").toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
}

// รายชื่อตัวละครในตัวกรอง: เรียงตามรายชื่อกลาง ตามด้วยชื่อที่ใช้ในไฟล์แต่ยังไม่อยู่ในรายชื่อกลาง
// แสดงเฉพาะตัวละครที่มีไฟล์ในหมวดที่ดูอยู่ (และระดับชั้นที่เลือก) กดแล้วจะได้ไม่เจอหน้าว่าง
export function charNamesFor(cat = "all") {
  const names = new Map(characterList().map((n) => [n, 0]));
  for (const a of assets()) if (gradeOk(a) && catMatches(a, cat || "all")) for (const c of charsOf(a)) names.set(c, (names.get(c) || 0) + 1);
  return [...names.entries()].filter(([, n]) => n > 0);
}

// ใช้ตัวกรองทั้งหมดยกเว้นหมวด (ตัวเลขบนหมวดจะได้นับตามตัวกรองที่ใช้อยู่)
export function baseList(params) {
  const charNames = charNamesFor(params.cat).map(([n]) => n);
  const vis = visibleFilters(params.cat, charNames);
  const p = params;
  const pickedChars = charsParam(p);
  return assets().filter((a) =>
    gradeOk(a)
    && matchesQuery(a, p.q)
    && (!p.src || (p.src === "claude" ? a.source !== "team-upload" : a.source === "team-upload"))
    && (!p.by || a.uploadedBy === p.by)
    && (!vis.ori || !p.ori || a.orientation === p.ori)
    && (!vis.mot || !p.mot || a.motion === p.mot)
    && (!vis.fmt || !p.fmt || formatKey(a) === p.fmt)
    && (!vis.char || !pickedChars.length || charsOf(a).some((c) => pickedChars.includes(c)))
    && (!vis.transp || !p.transp || a.transparent)
    && (!p.source || !!(a.sourceFile || a.sourceLink)),
  );
}

export function libraryList(params) {
  const items = baseList(params).filter((a) => catMatches(a, params.cat || "all"));
  const sort = params.sort || "new";
  return items.slice().sort((x, y) =>
    sort === "name" ? x.name.localeCompare(y.name, "th")
      : sort === "code" ? x.code.localeCompare(y.code, "en", { numeric: true })
        : (y.updatedAt || "").localeCompare(x.updatedAt || ""));
}

export function activeFilterCount(params) {
  const vis = visibleFilters(params.cat, charNamesFor(params.cat).map(([n]) => n));
  return FILTER_KEYS.filter((k) => params[k] && (vis[k] ?? true)).length;
}
