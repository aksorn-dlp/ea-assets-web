// จุดเริ่มของเว็บ: โหลดข้อมูล สลับหน้าตาม URL แล้ววาดหน้าใหม่ทุกครั้งที่ข้อมูลเปลี่ยน
// หน้า: #/home  #/library  #/claude  #/trash  #/admin-tags  #/admin-std  #/admin-members  #/connect  #/renew

import { h, clear } from "./dom.js";
import { state, t, load, loadData, subscribe, emit, setUi, parseHash, applyTheme, navigate } from "./store.js";
import { setUnauthorizedHandler } from "./github.js";
import { sidebar } from "./components/sidebar.js";
import { topbar } from "./components/topbar.js";
import { toastBar } from "./components/toast.js";
import { confirmDialog } from "./components/confirm.js";
import { uploadDialog, openUpload, closeUpload, uploadOpen } from "./components/upload.js";
import { homePage } from "./pages/home.js";
import { libraryPage } from "./pages/library.js";
import { claudePage, rulesDialog } from "./pages/claude.js";
import { overviewDialog } from "./components/overview-dialog.js";
import { trashPage } from "./pages/trash.js";
import { adminTagsPage } from "./pages/admin-tags.js";
import { adminMembersPage } from "./pages/admin-members.js";
import { adminStandardPage } from "./pages/admin-standard.js";
import { connectPage } from "./pages/connect.js";
import { renewPage } from "./pages/renew.js";
import { keyWarning } from "./components/key-warning.js";

const root = document.getElementById("app");

// จอแคบ (มือถือ): เมนูซ้ายย่อเหลือไอคอนเสมอ
const narrow = window.matchMedia("(max-width: 760px)");
narrow.addEventListener("change", () => emit());

const PAGES = {
  home: { title: "home.title", render: (ctx) => homePage(ctx) },
  library: { title: "lib.title", render: (ctx) => libraryPage(ctx) },
  claude: { title: "side.claude", render: () => claudePage() },
  trash: { title: "side.trash", render: () => trashPage() },
  "admin-tags": { title: "side.admin", render: () => adminOnly(adminTagsPage) },
  "admin-std": { title: "side.admin", render: () => adminOnly(adminStandardPage) },
  "admin-members": { title: "side.admin", render: () => adminOnly(adminMembersPage) },
  // หน้าเต็มจอ ไม่มีเมนูซ้ายและแถบบน
  connect: { title: "cn.title", full: true, render: () => connectPage("first") },
  renew: { title: "cn.rTitle", full: true, render: () => renewPage() },
};

// เมนูจัดการคลังเฉพาะผู้ดูแล (ชื่ออยู่ใน admins ของ tags.json)
const adminOnly = (page) => (state.isAdmin ? page() : h("div", { class: "simple-page" }, h("p", null, t("ad.notAdmin"))));

const ctx = {
  onAdd: (request) => openUpload(request),
  // ปุ่ม "ซิงก์": โหลด catalog.json ล่าสุด
  onSync: async () => {
    setUi({ syncing: true });
    await loadData();
    setUi({ syncing: false });
  },
};

let lastView = "";
let dialogOpener = null;
let shownAnims = null;   // ชิ้นที่เปิดอยู่รอบก่อน (แผงรายละเอียด หน้าต่างลอย toast)
let lastSideOpen = null; // เมนูซ้ายรอบก่อนขยายอยู่ไหม

// เล่นภาพเคลื่อนไหวเฉพาะชิ้นที่เพิ่งเปิดใหม่ (หน้าวาดใหม่ทุกครั้งที่ข้อมูลเปลี่ยน ถ้าไม่เช็ก แผงจะเลื่อนเข้ามาซ้ำทุกครั้งที่กดปุ่ม)
function playEntrances() {
  const now = new Set();
  for (const el of root.querySelectorAll("[data-anim]")) {
    const key = el.dataset.anim;
    now.add(key);
    if (shownAnims && !shownAnims.has(key)) el.classList.add("anim-in");
  }
  shownAnims = now;

  const app = root.querySelector(".app");
  if (app) {
    const open = !app.classList.contains("side-collapsed");
    if (lastSideOpen !== null && lastSideOpen !== open) app.querySelector(".sidebar")?.classList.add(open ? "anim-expand" : "anim-collapse");
    lastSideOpen = open;
  }
} // ปุ่มที่ใช้เปิดหน้าต่างลอย (ปิดแล้วโฟกัสกลับที่ปุ่มนี้)

function render() {
  if (state.error) {
    clear(root).append(h("p", { style: { padding: "28px" } }, t("load.error") + ": " + state.error));
    return;
  }
  if (!state.ready) return;

  // จำปุ่มที่โฟกัสอยู่และตำแหน่งที่เลื่อนไว้ วาดใหม่แล้วคืนค่าเดิม (ผู้ใช้จะไม่หลงตำแหน่ง)
  const active = document.activeElement;
  const focusKey = active?.dataset?.key;
  const caret = active?.tagName === "INPUT" && active.type !== "checkbox" ? [active.selectionStart, active.selectionEnd] : null;
  const hadDialog = !!root.querySelector(".overlay");
  const scrolls = {};
  if (lastView === state.route.view) {
    for (const el of root.querySelectorAll("[data-scroll]")) scrolls[el.dataset.scroll] = el.scrollTop;
  }
  lastView = state.route.view;

  // ยังไม่มีกุญแจ: คนนอกทีมเห็นแค่หน้าเชื่อมต่อ
  let view = state.route.view;
  if (state.needsKey && view !== "connect" && view !== "renew") view = "connect";
  const page = PAGES[view] || PAGES.home;
  document.title = t(page.title) + " · " + t("site.title");

  const app = page.full ? h("main", { id: "content", tabindex: "-1" }, page.render(ctx), toastBar()) : h("div", { class: "app" + (state.prefs.side && !narrow.matches ? "" : " side-collapsed") },
    sidebar(ctx),
    h("div", { class: "main" },
      keyWarning(),
      topbar(),
      h("main", { class: "content", id: "content", tabindex: "-1" }, page.render(ctx)),
    ),
    uploadDialog(),
    rulesDialog(),
    overviewDialog(),
    confirmDialog(),
    toastBar(),
  );
  clear(root).append(app);
  playEntrances();

  for (const el of root.querySelectorAll("[data-scroll]")) {
    if (scrolls[el.dataset.scroll]) el.scrollTop = scrolls[el.dataset.scroll];
  }
  const hasDialog = !!root.querySelector(".overlay");
  let restored = false;
  if (!hadDialog && hasDialog) {
    // เพิ่งเปิดหน้าต่างลอย: จำปุ่มที่ใช้เปิด แล้วย้ายโฟกัสเข้าไปในหน้าต่าง
    dialogOpener = focusKey || null;
    const dlg = [...root.querySelectorAll(".overlay [role='dialog'], .overlay [role='alertdialog']")].pop();
    const first = dlg?.querySelector("[data-key='cf-cancel'], [data-key='up-pick'], button, a[href], input");
    if (first) { first.focus({ preventScroll: true }); restored = true; }
  }
  if (focusKey && !restored) {
    const again = root.querySelector(`[data-key="${CSS.escape(focusKey)}"]`);
    if (again) {
      again.focus({ preventScroll: true });
      if (caret && again.setSelectionRange) again.setSelectionRange(caret[0], caret[1]);
      restored = true;
    }
  }
  if (hadDialog && !hasDialog) {
    if (!restored && dialogOpener) root.querySelector(`[data-key="${CSS.escape(dialogOpener)}"]`)?.focus({ preventScroll: true });
    dialogOpener = null;
  }
}

// หน้าต่างลอยเปิดอยู่: กด Tab แล้วโฟกัสวนอยู่ในหน้าต่าง ไม่หลุดไปหน้าด้านหลัง
function trapFocus(e) {
  const dialogs = root.querySelectorAll(".overlay [role='dialog'], .overlay [role='alertdialog']");
  const dialog = dialogs[dialogs.length - 1];
  if (!dialog) return;
  const items = [...dialog.querySelectorAll("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])")]
    .filter((el) => !el.disabled && el.offsetParent !== null);
  if (!items.length) return;
  const first = items[0], last = items[items.length - 1];
  if (!dialog.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
  else if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
}

// ปุ่ม Esc: ปิดหน้าต่างยืนยัน → ปิดเมนู → ปิดแผงรายละเอียด
document.addEventListener("keydown", (e) => {
  if (e.key === "Tab") return trapFocus(e);
  if (e.key !== "Escape") return;
  if (state.ui.confirm) return setUi({ confirm: null });
  if (uploadOpen()) return closeUpload();
  if (state.ui.rules) return setUi({ rules: false });
  if (state.ui.overview) return setUi({ overview: false });
  if (state.ui.menu) {
    // ปิดเมนูแล้วโฟกัสกลับที่ปุ่มที่ใช้เปิด
    const owner = { account: "account", grade: "grade" }[state.ui.menu] || "f-" + state.ui.menu;
    setUi({ menu: "" });
    root.querySelector(`[data-key="${CSS.escape(owner)}"]`)?.focus();
    return;
  }
  if (state.route.view === "library" && state.route.params.sel) {
    const p = { ...state.route.params };
    delete p.sel;
    navigate("library", p, { replace: true });
  }
});

// ลิงก์ "ข้ามไปเนื้อหา": พาโฟกัสไปที่เนื้อหาโดยไม่เปลี่ยนที่อยู่หน้า
document.querySelector(".skip-link")?.addEventListener("click", (e) => {
  e.preventDefault();
  document.getElementById("content")?.focus();
});

window.addEventListener("hashchange", () => {
  if (!location.hash.startsWith("#/")) return; // ไม่ใช่ที่อยู่หน้า (เช่น #content) ไม่ต้องเปลี่ยนหน้า
  state.route = parseHash();
  state.ui.menu = "";
  emit();
});

// GitHub ตอบ 401 (กุญแจหมดอายุ/ถูกยกเลิก) → เปิดหน้าต่ออายุเอง
setUnauthorizedHandler(() => { if (state.route.view !== "renew") navigate("renew"); });

state.route = parseHash();
applyTheme();
subscribe(render);
load();
