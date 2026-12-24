// จุดเริ่มของเว็บ: โหลดข้อมูล สลับหน้าตาม URL แล้ววาดหน้าใหม่ทุกครั้งที่ข้อมูลเปลี่ยน
// หน้า: #/home  #/library  #/claude  #/trash  #/admin-tags  #/admin-std  #/admin-chars  #/admin-members  #/connect  #/renew

import { h, clear } from "./dom.js";
import { state, t, load, loadData, subscribe, emit, setUi, parseHash, applyTheme, navigate, sideOpen } from "./store.js";
import { setUnauthorizedHandler } from "./github.js";
import { sidebar } from "./components/sidebar.js";
import { topbar } from "./components/topbar.js";
import { toastBar } from "./components/toast.js";
import { confirmDialog } from "./components/confirm.js";
import { uploadDialog, openUpload, closeUpload, uploadOpen, closeUploadMenu } from "./components/upload.js";
import { cancelEdit } from "./components/detail-panel.js";
import { homePage } from "./pages/home.js";
import { libraryPage } from "./pages/library.js";
import { claudePage, rulesDialog } from "./pages/claude.js";
import { overviewDialog } from "./components/overview-dialog.js";
import { imageViewer } from "./components/image-viewer.js";
import { trashPage } from "./pages/trash.js";
import { adminTagsPage } from "./pages/admin-tags.js";
import { adminMembersPage } from "./pages/admin-members.js";
import { adminCharactersPage } from "./pages/admin-characters.js";
import { adminStandardPage } from "./pages/admin-standard.js";
import { connectPage } from "./pages/connect.js";
import { renewPage } from "./pages/renew.js";
import { keyWarning } from "./components/key-warning.js";
import { authEnabled } from "./auth.js";
import { captureLibrary, playLibraryMotion } from "./motion.js";
import { keepAudioOnly } from "./components/media.js";
import { hasLoginCallback, completeLoginFromUrl } from "./login.js";

const root = document.getElementById("app");

const PAGES = {
  home: { title: "home.title", render: (ctx) => homePage(ctx) },
  library: { title: "lib.title", render: (ctx) => libraryPage(ctx) },
  claude: { title: "side.claude", render: () => claudePage() },
  trash: { title: "side.trash", render: () => trashPage() },
  "admin-tags": { title: "side.admin", render: () => adminOnly(adminTagsPage) },
  "admin-std": { title: "side.admin", render: () => adminOnly(adminStandardPage) },
  "admin-chars": { title: "side.admin", render: () => adminOnly(adminCharactersPage) },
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

// หน้ารอโหลด / โหลดไม่สำเร็จ (ก่อนมีรายการไฟล์) · โหลดไม่สำเร็จมีปุ่ม "ลองใหม่"
function bootScreen() {
  if (state.error) {
    return h("main", { class: "boot", id: "content", tabindex: "-1" },
      h("section", { class: "boot-card", role: "alert" },
        h("b", null, t("load.error")),
        h("p", null, state.error),
        h("button", {
          class: "btn btn-primary", type: "button", dataset: { key: "boot-retry" },
          onClick: () => { state.error = ""; emit(); load(); },
        }, t("load.retry")),
      ));
  }
  return h("main", { class: "boot", id: "content", tabindex: "-1" }, h("span", { class: "boot-msg", role: "status" }, state.text["load.loading"] || "กำลังโหลด…"));
}

let pendingRender = false;
function render() {
  // ดูวิดีโอเต็มจออยู่: เลื่อนการวาดหน้าใหม่ไปหลังออกจากเต็มจอ (ถ้าวาดตอนนี้ วิดีโอจะหลุดจากเต็มจอทันที)
  if (document.fullscreenElement && root.contains(document.fullscreenElement)) { pendingRender = true; return; }
  pendingRender = false;
  if (state.error || !state.ready) {
    const key = document.activeElement?.dataset?.key;
    clear(root).append(bootScreen());
    if (key) root.querySelector(`[data-key="${CSS.escape(key)}"]`)?.focus();
    return;
  }

  // จำปุ่มที่โฟกัสอยู่และตำแหน่งที่เลื่อนไว้ วาดใหม่แล้วคืนค่าเดิม (ผู้ใช้จะไม่หลงตำแหน่ง)
  const active = document.activeElement;
  const focusKey = active?.dataset?.key;
  // ช่องพิมพ์ที่กำลังพิมพ์อยู่ (input และ textarea): จำตำแหน่งเคอร์เซอร์และตำแหน่งเลื่อน
  // (ช่องเลือกค่าอย่างแถบเลื่อน range และ checkbox ไม่มีเคอร์เซอร์ จึงไม่นับ)
  const typing = (active?.tagName === "INPUT" && ["text", "search", "url", "email", "tel", "password"].includes(active.type)) || active?.tagName === "TEXTAREA";
  const caret = typing ? [active.selectionStart, active.selectionEnd, active.scrollTop] : null;
  const hadDialog = !!root.querySelector(".overlay");
  const before = lastView === "library" && state.route.view === "library" ? captureLibrary(root) : null;
  const scrolls = {};
  if (lastView === state.route.view) {
    for (const el of root.querySelectorAll("[data-scroll]")) scrolls[el.dataset.scroll] = el.scrollTop;
  }
  lastView = state.route.view;

  // ยังไม่มีกุญแจ: คนนอกทีมเห็นแค่หน้าเชื่อมต่อ
  let view = state.route.view;
  if (state.needsKey && view !== "connect" && view !== "renew") view = "connect";
  // เสียงเล่นต่อได้เฉพาะตอนแผงของไฟล์เสียงนั้นยังเปิดอยู่ (ปิดแผง เปลี่ยนไฟล์ เปลี่ยนหน้า = หยุด)
  const selAsset = view === "library" && state.route.params.sel ? state.catalog?.assets?.find((x) => x.code === state.route.params.sel) : null;
  keepAudioOnly(selAsset?.kind === "audio" ? selAsset.path : "");
  const page = PAGES[view] || PAGES.home;
  document.title = t(page.title) + " · " + t("site.title");

  const app = page.full ? h("main", { id: "content", tabindex: "-1" }, page.render(ctx), toastBar()) : h("div", { class: "app" + (sideOpen() ? "" : " side-collapsed") },
    sidebar(ctx),
    h("div", { class: "main" },
      keyWarning(),
      topbar(),
      h("main", { class: "content", id: "content", tabindex: "-1" }, page.render(ctx)),
    ),
    uploadDialog(),
    rulesDialog(),
    overviewDialog(),
    state.route.view === "library" ? imageViewer() : null,
    confirmDialog(),
    toastBar(),
  );
  clear(root).append(app);
  playEntrances();

  for (const el of root.querySelectorAll("[data-scroll]")) {
    if (scrolls[el.dataset.scroll]) el.scrollTop = scrolls[el.dataset.scroll];
  }
  playLibraryMotion(root, before);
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
      if (caret && again.setSelectionRange) { again.setSelectionRange(caret[0], caret[1]); again.scrollTop = caret[2]; }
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

// ปุ่ม Esc: ปิดหน้าต่างยืนยัน → ปิดภาพใหญ่ → ปิดเมนู → ปิดแผงรายละเอียด
document.addEventListener("keydown", (e) => {
  if (e.key === "Tab") return trapFocus(e);
  if (e.key !== "Escape") return;
  if (state.ui.confirm) return setUi({ confirm: null });
  if (state.ui.viewer) return setUi({ viewer: null }); // ปิดภาพใหญ่ก่อน แผงรายละเอียดยังเปิดอยู่
  if (closeUploadMenu()) return;   // เมนูแท็กในหน้าต่างเพิ่มไฟล์เปิดอยู่: ปิดเมนูก่อน ไม่ปิดทั้งหน้าต่าง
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
  if (cancelEdit()) return;         // กำลังแก้คำอธิบาย: Esc ยกเลิกการแก้ก่อน ไม่ปิดทั้งแผง
  if (state.route.view === "library" && state.route.params.sel) {
    const p = { ...state.route.params };
    const code = p.sel;
    delete p.sel;
    navigate("library", p, { replace: true });
    // ปิดแผงแล้วโฟกัสกลับที่การ์ดของไฟล์นั้น (คนใช้คีย์บอร์ดจะไม่หลงตำแหน่ง)
    root.querySelector(`[data-key="${CSS.escape("card-" + code)}"]`)?.focus();
  }
});

// ลิงก์ "ข้ามไปเนื้อหา": พาโฟกัสไปที่เนื้อหาโดยไม่เปลี่ยนที่อยู่หน้า
document.querySelector(".skip-link")?.addEventListener("click", (e) => {
  e.preventDefault();
  document.getElementById("content")?.focus();
});

document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement && pendingRender) render(); });

window.addEventListener("hashchange", () => {
  if (!location.hash.startsWith("#/")) return; // ไม่ใช่ที่อยู่หน้า (เช่น #content) ไม่ต้องเปลี่ยนหน้า
  state.route = parseHash();
  state.ui.menu = "";
  state.ui.viewer = null; // เปลี่ยนหน้าหรือเปลี่ยนไฟล์ที่เลือก: ปิดภาพใหญ่ที่ค้างอยู่
  emit();
});

// GitHub ตอบ 401 (กุญแจหมดอายุ/ถูกยกเลิก) → เปิดหน้าต่ออายุเอง · ถ้าเปิดการล็อกอินด้วย GitHub ไว้ พาไปหน้าเข้าสู่ระบบ
setUnauthorizedHandler(() => {
  const to = authEnabled() ? "connect" : "renew";
  if (state.route.view !== to) navigate(to);
});

state.route = parseHash();
applyTheme();
subscribe(render);
// GitHub พากลับมาพร้อม ?code=… (ล็อกอินด้วย GitHub): แลกบัตรผ่านให้เสร็จก่อนโหลดรายการจากคลัง
if (hasLoginCallback()) emit();
completeLoginFromUrl().then(() => { state.route = parseHash(); load(); });
