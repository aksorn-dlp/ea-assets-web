// จัดการคลัง › สมาชิก (เฉพาะผู้ดูแล)
// ตั้งชื่อเล่นให้แต่ละบัญชี GitHub เว็บจะแสดงชื่อเล่นแทนชื่อบัญชีทุกที่ (การ์ด แผงรายละเอียด ตัวกรอง "คนอัป")
// รายชื่อ = คนที่เคยอัปโหลด + ผู้ดูแล + คนที่ตั้งชื่อเล่นไว้แล้ว + บัญชีที่เชื่อมต่ออยู่ · กด "บันทึก" = 1 commit แก้ tags.json

import { h } from "../dom.js";
import { state, t, assets, setUi, saving } from "../store.js";
import { saveMemberName } from "../actions.js";
import { adminHead } from "./admin-standard.js";

export function adminMembersPage() {
  const files = new Map();
  for (const a of assets()) if (a.uploadedBy) files.set(a.uploadedBy, (files.get(a.uploadedBy) || 0) + 1);
  const members = state.tags.members || {};
  const logins = [...new Set([...files.keys(), ...(state.tags.admins || []), ...Object.keys(members), state.login].filter(Boolean))]
    .sort((x, y) => x.localeCompare(y, "en"));
  const drafts = state.ui.memberDraft || {};

  const rows = logins.map((login) => {
    const saved = members[login] || "";
    const draft = drafts[login] ?? saved;
    const changed = draft.trim() !== saved;
    const save = async () => {
      const ok = await saving(() => saveMemberName(login, draft), draft.trim() ? t("mb.toastSaved", { login, name: draft.trim() }) : t("mb.toastCleared", { login }));
      // ล้างที่พิมพ์ไว้เมื่อบันทึกสำเร็จเท่านั้น (และไม่ได้พิมพ์ต่อระหว่างรอ)
      if (ok && state.ui.memberDraft?.[login] === draft) setUi({ memberDraft: { ...state.ui.memberDraft, [login]: undefined } });
    };
    return h("div", { class: "member-row" },
      h("div", { class: "member-who" },
        h("b", { translate: "no" }, login),
        h("span", { class: "muted" }, [
          t("mb.files", { n: files.get(login) || 0 }),
          (state.tags.admins || []).includes(login) ? t("mb.admin") : null,
          login === state.login ? t("mb.you") : null,
        ].filter(Boolean).join(" · ")),
      ),
      h("label", { class: "visually-hidden", for: "mb-" + login }, t("mb.nameFor", { login })),
      h("input", {
        id: "mb-" + login, name: "member-name", class: "member-input", type: "text", maxlength: "40", autocomplete: "off", spellcheck: "false",
        placeholder: t("mb.placeholder"), value: draft, dataset: { key: "mb-" + login },
        onInput: (e) => setUi({ memberDraft: { ...drafts, [login]: e.target.value } }),
        onKeydown: (e) => { if (e.key === "Enter" && changed) save(); },
      }),
      h("button", { class: "btn-small accent", type: "button", disabled: !changed, "aria-label": t("mb.save") + " " + login, dataset: { key: "mb-save-" + login }, onClick: save }, t("mb.save")),
    );
  });

  return h("div", { class: "page-scroll" },
    h("div", { class: "simple-page" },
      adminHead("admin-members"),
      h("p", { class: "page-lead" }, t("mb.lead")),
      logins.length ? h("div", { class: "member-list" }, rows) : h("div", { class: "dashed-empty" }, t("mb.none")),
    ),
  );
}
