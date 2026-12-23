// รูปพรีวิวของไฟล์เสียง แยกตามหมวดให้ดูออกทันที (สีอยู่ใน css/tokens.css: --wave, --wave-sfx, --wave-voice)
// เพลง BG = เส้นคลื่นยาวต่อเนื่อง + ตัวโน้ต · SFX = เส้นแตกกระจาย + สายฟ้า · เสียงพากย์ = แท่งเสียงพูดเป็นคำ ๆ + ไมโครโฟน

import { svg } from "../dom.js";

const CX = 80, CY = 60;
const f = (n) => n.toFixed(1);

// วงกลมกลางภาพ รองพื้นไอคอน
const disc = (color) => ({ tag: "circle", cx: CX, cy: CY, r: 21, fill: color });
const INK = "var(--thumb-bg)";
const line = (d, extra) => ({ d, fill: "none", stroke: INK, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round", ...extra });

// เส้นคลื่นเต็มความกว้าง ปลายสองข้างเรียวลง
function ribbon(height, cycles, phase) {
  let d = "";
  for (let x = 8; x <= 152; x += 3) {
    const p = (x - 8) / 144;
    const y = CY + Math.sin(p * Math.PI * 2 * cycles + phase) * height * Math.sin(p * Math.PI);
    d += (d ? "L" : "M") + x + " " + f(y);
  }
  return d;
}
function music() {
  const c = "var(--wave)";
  const strand = (h, phase, opacity) => ({ d: ribbon(h, 3, phase), fill: "none", stroke: c, "stroke-width": 3, "stroke-linecap": "round", "stroke-linejoin": "round", opacity });
  return [
    strand(34, 0, 1), strand(24, 0.9, 0.55), strand(14, 1.8, 0.3),
    disc(c),
    line("M75 67.5V51.5l13-3V64.5"),
    { tag: "circle", cx: 71.8, cy: 67.5, r: 4.2, fill: INK },
    { tag: "circle", cx: 84.8, cy: 64.5, r: 4.2, fill: INK },
  ];
}

function sfx() {
  const c = "var(--wave-sfx)";
  const n = 16;
  let long = "", short = "";
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const ray = (r1, r2) => `M${f(CX + Math.cos(a) * r1)} ${f(CY + Math.sin(a) * r1)}L${f(CX + Math.cos(a) * r2)} ${f(CY + Math.sin(a) * r2)}`;
    if (i % 2) short += ray(29, 35); else long += ray(29, 45);
  }
  const rays = (d, opacity) => ({ d, fill: "none", stroke: c, "stroke-width": 4.5, "stroke-linecap": "round", opacity });
  return [rays(long, 1), rays(short, 0.55), disc(c), { d: "M83 46L70.5 62.5H78.5L76.5 74L89.5 57.5H81.5Z", fill: INK, stroke: INK, "stroke-width": 1.5, "stroke-linejoin": "round" }];
}

// ความสูงแท่งข้างละ 2 คำ (0 = ช่องว่างระหว่างคำ)
const WORDS = [14, 30, 20, 0, 24, 46, 34, 16];
function voice() {
  const c = "var(--wave-voice)";
  let d = "";
  WORDS.forEach((h, i) => {
    if (!h) return;
    for (const x of [10 + i * 6, 150 - i * 6]) d += `M${x} ${f(CY - h / 2)}V${f(CY + h / 2)}`;
  });
  return [
    { d, fill: "none", stroke: c, "stroke-width": 3.6, "stroke-linecap": "round" },
    disc(c),
    { tag: "rect", x: 75.5, y: 46, width: 9, height: 16, rx: 4.5, fill: INK },
    line("M71 58a9 9 0 0 0 18 0M80 67v5.5M75.5 72.5h9", { "stroke-width": 2.6 }),
  ];
}

const ART = { "audio/music": music, "audio/sfx": sfx, "audio/voice": voice };
export const audioArt = (sub) => svg("0 0 160 120", (ART[sub] || music)());
