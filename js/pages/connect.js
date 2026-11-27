// หน้าเชื่อมต่อครั้งแรก (#/connect) และต่ออายุกุญแจ (#/renew ใช้หน้าเดียวกัน โหมด renew)
// พื้นม่วงทั้งหน้า การ์ดขาวกลางจอ: ซ้าย = ขั้นตอน 3 ขั้นพร้อมสถานะ · ขวา = แสดงทีละขั้น
// ปุ่ม "ย้อนกลับ" และปุ่มหลักอยู่ล่างขวาเสมอ

import { h, icon } from "../dom.js";
import { state, t, emit, assets, navigate, loadData } from "../store.js";
import { saveToken, looksLikeToken, testConnection } from "../github.js";
import { authEnabled } from "../auth.js";
import { loginView } from "./connect-login.js";

const NEW_TOKEN_URL = "https://github.com/settings/personal-access-tokens/new";
const TOKEN_LIST_URL = "https://github.com/settings/personal-access-tokens";

// ค่าในหน้านี้ (ไม่เก็บกุญแจไว้ใน URL หรือที่อื่นจนกว่าจะทดสอบผ่าน)
let C = null;
// method: "" = ยังไม่เลือกวิธี (แสดงปุ่มเข้าสู่ระบบด้วย GitHub) · "key" = วิธีกุญแจเดิม (ถ้าปิดการล็อกอิน ใช้วิธีนี้เลย)
const reset = (mode) => { C = { mode, method: authEnabled() ? "" : "key", step: 1, token: "", remember: true, error: "", testing: false, result: null }; };
const set = (patch) => { Object.assign(C, patch); emit(); };

export const thaiDate = (d) => new Intl.DateTimeFormat("th-TH-u-ca-gregory", { day: "numeric", month: "short", year: "numeric" }).format(d);

async function runTest() {
  set({ testing: true, error: "", result: null });
  try {
    const r = await testConnection(C.token.trim());
    saveToken(C.token.trim(), C.remember);
    await loadData(); // โหลดรายการจริงจากคลัง (ใช้นับไฟล์ในขั้นที่ 3)
    set({ testing: false, result: r, step: 3 });
  } catch (e) {
    set({ testing: false, error: String(e.message || e) });
  }
}

export function connectPage(mode) {
  if (!C || C.mode !== mode) reset(mode);
  if (!C.method) return loginView(() => set({ method: "key" }));
  const renew = mode === "renew";
  const step = C.step;
  const r = renew ? "r" : "";

  const stepDefs = renew
    ? [[t("cn.rst1"), t("cn.rst1s")], [t("cn.rst2"), t("cn.rst2s")], [t("cn.st3"), t("cn.rst3s")]]
    : [[t("cn.st1"), t("cn.st1s")], [t("cn.st2"), t("cn.st2s")], [t("cn.st3"), t("cn.st3s")]];
  const settings = renew
    ? [[t("cn.rset1k"), t("cn.rset1v")], [t("cn.rset2k"), t("cn.rset2v")], [t("cn.rset3k"), t("cn.set4v")]]
    : [1, 2, 3, 4].map((n) => [t("cn.set" + n + "k"), t("cn.set" + n + "v")]);

  const aside = h("aside", { class: "cn-aside" },
    h("div", { class: "cn-brand" },
      h("img", { src: "assets/logo.svg", alt: "", width: 42, height: 42 }),
      h("span", { class: "brand-name", translate: "no" }, h("b", null, t("site.brand")), h("span", null, t("site.brandSub"))),
    ),
    h("div", { class: "cn-head" }, h("h1", null, renew ? t("cn.rTitle") : t("cn.title")), h("span", null, renew ? t("cn.rSub") : t("cn.sub"))),
    h("ol", { class: "cn-steps", "aria-label": t("cn.stepsAria") }, stepDefs.map(([title, sub], i) => {
      const n = i + 1, done = n < step, cur = n === step;
      return h("li", { class: "cn-step" + (done ? " done" : "") + (cur ? " cur" : ""), "aria-current": cur ? "step" : null },
        h("span", { class: "cn-dot" }, done ? icon("check") : String(n)),
        h("span", { class: "cn-step-text" }, h("b", null, title), h("span", null, sub)),
      );
    })),
  );

  let body;
  if (step === 1) {
    body = h("div", { class: "cn-body" },
      h("h2", null, renew ? t("cn.rst1") : t("cn.st1")),
      h("p", null, t("cn." + r + "s1Text")),
      h("div", { class: "cn-table" + (renew ? " renew" : "") }, settings.map(([k, v], i) => h("div", { class: "cn-row" },
        h("span", { class: "cn-num" }, String(i + 1)), h("span", { class: "cn-k" }, k), h("span", { class: "cn-v" }, v)))),
      h("span", { class: "cn-note" }, t("cn." + r + "s1Note")),
    );
  } else if (step === 2) {
    const bad = C.token.trim() && !looksLikeToken(C.token);
    body = h("div", { class: "cn-body" },
      h("h2", null, t("cn.s2Title")),
      h("p", null, t("cn.s2Text")),
      h("label", { for: "cn-token", class: "cn-label" }, t("cn.tokenLabel")),
      h("div", { class: "cn-token-row" },
        h("input", {
          id: "cn-token", type: "password", name: "github-token", autocomplete: "off", spellcheck: "false",
          placeholder: "github_pat_…", value: C.token, class: bad ? "bad" : null, "aria-invalid": bad ? "true" : null,
          "aria-describedby": bad ? "cn-token-err" : null, dataset: { key: "cn-token" },
          onInput: (e) => { C.token = e.target.value; C.error = ""; emit(); },
          onKeydown: (e) => { if (e.key === "Enter" && looksLikeToken(C.token)) runTest(); },
        }),
        h("button", {
          class: "btn btn-secondary neutral", type: "button", dataset: { key: "cn-paste" },
          onClick: async () => {
            // ครั้งแรกเบราว์เซอร์จะถามว่าอนุญาตให้อ่านคลิปบอร์ดไหม ถ้าไม่อนุญาตหรือเบราว์เซอร์ไม่รองรับ ให้ใช้ Ctrl + V แทน
            let text;
            try { text = (await navigator.clipboard.readText()).trim(); }
            catch { set({ error: t("cn.pasteFail") }); document.getElementById("cn-token")?.focus(); return; }
            set({ token: text, error: text ? "" : t("cn.pasteEmpty") });
          },
        }, t("cn.paste")),
      ),
      bad ? h("span", { id: "cn-token-err", class: "cn-err", role: "alert" }, t("cn.badPrefix")) : null,
      C.error ? h("span", { class: "cn-err", role: "alert" }, C.error) : null,
      h("label", { class: "cn-check" },
        h("input", { type: "checkbox", checked: C.remember, dataset: { key: "cn-remember" }, onChange: (e) => set({ remember: e.target.checked }) }),
        h("span", null, t("cn.remember"), C.remember ? null : h("span", { class: "cn-note" }, " · " + t("cn.rememberNote"))),
      ),
      h("div", { class: "cn-safe" }, icon("lock"), h("span", null, t("cn.safe"))),
    );
  } else {
    const n = assets().length, s = state.standard.slots.filter((x) => x.code).length;
    body = h("div", { class: "cn-body" },
      h("h2", null, t("cn.s3Title")),
      h("div", { class: "cn-ok", role: "status" },
        h("span", { class: "cn-ok-icon" }, icon("check")),
        h("span", { class: "cn-ok-text" },
          h("b", null, renew ? t("cn.rOkTitle") : t("cn.okTitle")),
          h("span", null, renew ? t("cn.rOkText", { date: thaiDate(C.result.expiresAt) }) : t("cn.okText", { n, s })),
        ),
      ),
      C.result?.simulated ? h("span", { class: "cn-note" }, t("cn.sampleNote")) : null,
      h("div", { class: "cn-help" }, h("b", null, t("cn.failHead")), h("span", null, t("cn.failText"))),
    );
  }

  const canNext = step !== 2 || (looksLikeToken(C.token) && !C.testing);
  const next = () => {
    if (step === 1) set({ step: 2 });
    else if (step === 2) runTest();
    else { reset(mode); navigate("library", {}); }
  };

  const foot = h("div", { class: "cn-foot" },
    step > 1
      ? h("button", { class: "btn btn-secondary", type: "button", dataset: { key: "cn-back" }, onClick: () => set({ step: step - 1, error: "" }) }, t("cn.back"))
      : h("span", { class: "cn-note" }, renew ? t("cn.rFoot") : t("cn.foot")),
    h("div", { class: "cn-foot-btns" },
      step === 1 ? h("a", { class: "btn btn-secondary", href: renew ? TOKEN_LIST_URL : NEW_TOKEN_URL, target: "_blank", rel: "noopener noreferrer", dataset: { key: "cn-open" } }, t("cn.openGithub")) : null,
      h("button", {
        class: "btn btn-primary", type: "button", disabled: !canNext, title: canNext ? null : t("cn.need"), dataset: { key: "cn-next" }, onClick: next,
      }, C.testing ? t("cn.testing") : t("cn.next" + step)),
    ),
  );

  return h("div", { class: "cn-page" },
    h("div", { class: "cn-card" },
      aside,
      h("section", { class: "cn-main" }, h("span", { class: "cn-stepof" }, t("cn.stepOf", { n: step })), body, foot),
    ),
  );
}
