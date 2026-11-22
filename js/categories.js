// หมวดหลัก หมวดย่อย และรหัส (หัวข้อ 5 ของ BRIEF)

export const KINDS = [
  { key: "image", label: "ภาพ" },
  { key: "audio", label: "เสียง" },
  { key: "video", label: "วิดีโอ" },
  { key: "brand", label: "แบรนด์และ CI" },
];

export const SUBS = [
  { sub: "images/characters", kind: "image", prefix: "CHAR", label: "ตัวละคร" },
  { sub: "images/illustrations", kind: "image", prefix: "ILLUS", label: "ภาพประกอบ" },
  { sub: "images/scenes", kind: "image", prefix: "SCENE", label: "ฉากหลัง" },
  { sub: "audio/sfx", kind: "audio", prefix: "SFX", label: "เสียง SFX" },
  { sub: "audio/music", kind: "audio", prefix: "BG", label: "เสียง BG" },
  { sub: "audio/voice", kind: "audio", prefix: "VO", label: "เสียงพากย์" },
  { sub: "video/transitions", kind: "video", prefix: "TRANS", label: "Transition" },
  { sub: "video/clips", kind: "video", prefix: "CLIP", label: "วิดีโอสั้น" },
  { sub: "brand/intro", kind: "brand", prefix: "INTRO", label: "Intro" },
  { sub: "brand/outro", kind: "brand", prefix: "OUTRO", label: "Outro" },
  { sub: "brand/covers", kind: "brand", prefix: "COVER", label: "หน้าปก" },
  { sub: "brand/logos", kind: "brand", prefix: "LOGO", label: "โลโก้ในคลิป" },
  { sub: "brand/fonts", kind: "brand", prefix: "FONT", label: "ฟอนต์" },
  { sub: "brand/colors", kind: "brand", prefix: "COLOR", label: "ชุดสีในคลิป" },
  { sub: "brand/templates", kind: "brand", prefix: "TPL", label: "เทมเพลต HyperFrames" },
];

// หมวดไหนมีช่อง "ตัวละครในไฟล์นี้" (หมวดอื่นซ่อนช่องนี้)
// required = ต้องเลือกอย่างน้อย 1 · optional = เลือกได้ถ้ามีตัวละครอยู่ในไฟล์
export const CHAR_FIELD = {
  "images/characters": "required",
  "audio/voice": "required",
  "images/illustrations": "optional",
  "video/clips": "optional",
};
export const charFieldOf = (sub) => CHAR_FIELD[sub] || "";

export const GRADES_DEFAULT = ["ป.1", "ป.2", "ป.3", "ป.4", "ป.5", "ป.6", "ม.1", "ม.2", "ม.3", "ม.4", "ม.5", "ม.6"];

export const kindLabel = (kind) => KINDS.find((k) => k.key === kind)?.label ?? kind;
export const subInfo = (sub) => SUBS.find((s) => s.sub === sub);
export const subsOf = (kind) => SUBS.filter((s) => s.kind === kind);

// cat ใน URL: all | std | image | image/characters (ใช้ชื่อโฟลเดอร์หลังเครื่องหมาย /)
export function catMatches(asset, cat) {
  if (!cat || cat === "all") return true;
  if (cat === "std") return !!asset.role;
  if (!cat.includes("/")) return asset.kind === cat;
  return asset.kind + "/" + asset.sub.split("/")[1] === cat;
}

export function catKey(sub) {
  const s = subInfo(sub);
  return s ? s.kind + "/" + sub.split("/")[1] : sub;
}
