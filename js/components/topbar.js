// แถบบน: ช่องค้นหาทรงแคปซูลกลางจอ · ตัวเลือกระดับชั้น · รูปบัญชี
// พิมพ์ค้นหาจากหน้าไหนก็พาไปคลังสื่อ

import { h, icon } from "../dom.js";
import { state, t, setPref, setUi, navigate, toast, loadData } from "../store.js";
import { clearToken, keyExpiry } from "../github.js";
import { hasAppSession } from "../auth.js";
import { thaiDate } from "../pages/connect.js";

export function topbar() {
  const { view, params } = state.route;
  const grade = state.prefs.grade;
  const menuOpen = state.ui.menu === "grade";

  const onInput = (e) => {
    const q = e.target.value;
    if (view === "library") navigate("library", { ...params, q }, { replace: true });
    else navigate("library", { q });
  };

  return h("header", { class: "topbar" },
    h("div", { class: "search", role: "search" },
      icon("search"),
      h("input", {
        type: "search",
        name: "q",
        "aria-label": t("top.search"),
        placeholder: t("top.searchPh"),
        value: view === "library" ? params.q || "" : "",
        autocomplete: "off",
        spellcheck: "false",
        dataset: { key: "search" },
        onInput,
      }),
    ),
    (menuOpen || state.ui.menu === "account") ? h("button", { class: "menu-backdrop", type: "button", tabindex: "-1", "aria-label": t("top.closeMenu"), onClick: () => setUi({ menu: "" }) }) : null,
    h("span", { class: "menu-wrap" },
      h("button", {
        class: "grade-btn" + (grade !== "all" ? " on" : ""),
        type: "button",
        title: t("top.gradeTitle"),
        "aria-label": t("top.gradeTitle") + ": " + (grade === "all" ? t("top.gradeAll") : grade),
        "aria-expanded": menuOpen ? "true" : "false",
        dataset: { key: "grade" },
        onClick: () => setUi({ menu: menuOpen ? "" : "grade" }),
      }, icon("grade"), h("span", { class: "grade-text" }, grade === "all" ? t("top.gradeAll") : grade), icon("chevron", "icon chev")),
      menuOpen ? h("div", { class: "menu grade-menu", role: "group", "aria-label": t("top.gradeMenu") },
        ["all", ...state.grades].map((g) => h("button", {
          class: g === "all" ? "wide" : null,
          type: "button",
          "aria-pressed": grade === g ? "true" : "false",
          dataset: { key: "grade-" + g },
          onClick: () => { setUi({ menu: "" }); setPref("grade", g); document.querySelector("[data-key='grade']")?.focus(); },
        }, g === "all" ? t("top.gradeAll") : g)),
        h("span", { class: "note" }, t("top.gradeNote")),
      ) : null,
    ),
    accountMenu(),
  );
}

// รูปบัญชี "ฉัน": ชื่อบัญชี GitHub ที่เชื่อมต่อ วันหมดอายุกุญแจ ต่ออายุ และออกจากระบบ (ลบกุญแจออกจากเครื่อง)
function accountMenu() {
  const open = state.ui.menu === "account";
  const exp = keyExpiry();
  return h("span", { class: "menu-wrap" },
    h("button", {
      class: "avatar", type: "button", title: t("top.account"), "aria-label": t("top.me") + " – " + t("acc.menu"),
      "aria-expanded": open ? "true" : "false", dataset: { key: "account" },
      onClick: () => setUi({ menu: open ? "" : "account" }),
    }, t("top.me")),
    open ? h("div", { class: "menu account-menu", role: "group", "aria-label": t("acc.menu") },
      h("div", { class: "acc-head" },
        h("b", { translate: "no" }, state.login ? t("acc.signedIn", { login: state.login }) : t("top.account")),
        state.isAdmin ? h("span", { class: "only-admin" }, t("acc.admin")) : null,
        exp ? h("span", { class: "acc-exp" }, t("acc.expires", { date: thaiDate(exp) })) : null,
      ),
      hasAppSession() ? null : h("button", { class: "menu-opt check-opt", type: "button", dataset: { key: "acc-renew" }, onClick: () => { setUi({ menu: "" }); navigate("renew"); } }, t("acc.renew")),
      h("button", {
        class: "menu-opt check-opt danger", type: "button", dataset: { key: "acc-logout" },
        onClick: async () => {
          clearToken();
          setUi({ menu: "" });
          await loadData();
          navigate("connect");
          toast(t("acc.loggedOut"));
        },
      }, t("acc.logout")),
    ) : null,
  );
}
