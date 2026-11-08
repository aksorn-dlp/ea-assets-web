// หน้า "ใช้กับ Claude": 3 คอลัมน์ในจอเดียว ตัวอย่างคำสั่ง · ตั้งค่าครั้งแรก 4 ขั้น · กล่องม่วง "Claude ทำอะไรเบื้องหลัง"
// ปุ่ม "กฎตั้งชื่อไฟล์" มุมขวาบนเปิดตารางเป็นหน้าต่างลอย

import { h, icon, swapLabel } from "../dom.js";
import { state, t, setUi, copyText } from "../store.js";
import { SUBS, kindLabel } from "../categories.js";

const EXAMPLES = {
  "images/characters": "char-001-william-main.png", "images/illustrations": "illus-003-star-reward.svg", "images/scenes": "scene-001-classroom-day.jpg",
  "audio/sfx": "sfx-001-correct-ding.mp3", "audio/music": "bg-001-upbeat.mp3", "audio/voice": "vo-001-apple.mp3",
  "video/transitions": "trans-001-swipe-violet.webm", "video/clips": "clip-001-sparkle.webm",
  "brand/intro": "intro-001-ea-5s.mp4", "brand/outro": "outro-001-ea-subscribe.mp4", "brand/covers": "cover-001-vocab.png",
  "brand/logos": "logo-001-ea-full.svg", "brand/fonts": "font-001-heading-bold.ttf", "brand/colors": "color-001-ea-main.json", "brand/templates": "tpl-001-vocab-card/",
};
const FLOW_CODE = ["git pull", "standard.json", "catalog.json", "assets/", "npx hyperframes render", "git push"];

export function claudePage() {
  const prompts = [1, 2, 3].map((n) => {
    const key = "p" + n;
    const copied = state.ui.copied === key;
    return h("article", { class: "cl-card" },
      h("div", { class: "cl-card-head" },
        h("span", null, t("cl." + key + "t")),
        h("button", { class: "btn-small", type: "button", dataset: { key: "cl-copy-" + n }, onClick: () => copyText(key, t("cl." + key), "cl-" + key) }, swapLabel([t("copy.btn"), t("copy.done")], copied ? 1 : 0)),
      ),
      h("pre", { dataset: { select: "cl-" + key } }, t("cl." + key)),
      h("span", { class: "cl-note" }, t("cl." + key + "n")),
    );
  });

  const setup = [1, 2, 3, 4].map((n) => h("div", { class: "cl-step" },
    h("span", { class: "cl-step-num" }, String(n)),
    h("div", { class: "cl-step-text" },
      h("b", null, t("cl.s" + n + "t")),
      h("span", null, t("cl.s" + n)),
      state.text["cl.s" + n + "c"] ? h("code", { translate: "no" }, t("cl.s" + n + "c")) : null,
    ),
  ));

  const flow = FLOW_CODE.map((c, i) => h("div", { class: "cl-flow-row" },
    h("span", { class: "cl-flow-num" }, String(i + 1)),
    h("span", { class: "cl-flow-text" }, h("span", null, t("cl.f" + (i + 1))), h("code", { translate: "no" }, c)),
  ));

  return h("div", { class: "page-scroll" },
    h("div", { class: "cl" },
      h("div", { class: "cl-head" },
        h("div", { class: "cl-head-text" }, h("h1", null, t("cl.title")), h("p", null, t("cl.lead"))),
        h("button", { class: "btn btn-secondary neutral cl-rules-btn", type: "button", dataset: { key: "cl-rules" }, onClick: () => setUi({ rules: true }) }, icon("table"), t("cl.rules")),
      ),
      h("div", { class: "cl-cols" },
        h("section", { class: "cl-col" }, h("h2", null, t("cl.prompts")), prompts),
        h("section", { class: "cl-col" }, h("h2", null, t("cl.setup")), h("div", { class: "cl-steps" }, setup)),
        h("section", { class: "cl-col" }, h("h2", null, t("cl.flow")), h("div", { class: "cl-flow" }, flow)),
      ),
    ),
  );
}

// ตารางกฎตั้งชื่อไฟล์ (หน้าต่างลอย)
export function rulesDialog() {
  if (!state.ui.rules) return null;
  const close = () => setUi({ rules: false });
  return h("div", { class: "overlay", dataset: { anim: "rules" }, onMousedown: (e) => { if (e.target === e.currentTarget) close(); } },
    h("section", { class: "rules", role: "dialog", "aria-modal": "true", "aria-labelledby": "rules-title" },
      h("div", { class: "rules-head" },
        h("div", null, h("h2", { id: "rules-title" }, t("rules.title")), h("span", null, t("rules.lead"))),
        h("button", { class: "d-close", type: "button", "aria-label": t("rules.close"), dataset: { key: "rules-close" }, onClick: close }, icon("close")),
      ),
      // หัวหน้าต่างอยู่กับที่ เลื่อนเฉพาะตาราง แถบเลื่อนจึงอยู่ในกรอบ ไม่ทับมุมโค้ง
      h("div", { class: "rules-body", dataset: { scroll: "rules" } }, h("table", { class: "rules-table" },
        h("thead", null, h("tr", null, ["rules.cat", "rules.folder", "rules.prefix", "rules.example"].map((k) => h("th", { scope: "col" }, t(k))))),
        h("tbody", null, SUBS.map((s) => h("tr", null,
          h("td", null, kindLabel(s.kind) + " / " + s.label),
          h("td", { class: "mono", translate: "no" }, s.sub),
          h("td", { class: "prefix", translate: "no" }, s.prefix),
          h("td", { class: "mono", translate: "no" }, EXAMPLES[s.sub]),
        ))),
      )),
    ),
  );
}
