// จัดการคลัง › ของมาตรฐาน (เฉพาะผู้ดูแล)
// การ์ดช่อง 2 คอลัมน์: ภาพ ชื่อช่อง ใส่ตอนไหน หมวด รหัส + ชื่อไฟล์ · เปลี่ยนไฟล์ / แก้ชื่อ / ลบช่อง (กดสองครั้ง) · + เพิ่มช่องใหม่

import { h } from "../dom.js";
import { state, t, assets, newTags, setUi, saving } from "../store.js";
import { SUBS, subInfo, kindLabel } from "../categories.js";
import { slots } from "../admin.js";
import { setSlotFile, editSlot, deleteSlot, addSlot } from "../actions.js";
import { thumb } from "../components/thumb.js";

// หัวหน้าจัดการคลัง + แท็บ แท็ก / ของมาตรฐาน / สมาชิก (ใช้ร่วมกับ admin-tags.js, admin-members.js)
export function adminHead(view) {
  const tabs = [["admin-tags", t("ad.tabTags"), newTags().length, ""], ["admin-std", t("ad.tabStd"), 0, String(slots().length)], ["admin-chars", t("ad.tabChars"), 0, String((state.tags.characters || []).length)], ["admin-members", t("ad.tabMembers"), 0, ""]];
  return h("div", { class: "admin-head" },
    h("h1", null, t("ad.title"), h("span", { class: "only-admin" }, t("ad.only"))),
    // ลิงก์ไปหน้าย่อย (ไม่ใช่แท็บจริง) จึงใช้ nav + aria-current ให้โปรแกรมอ่านหน้าจอบอกถูก
    h("nav", { class: "seg admin-tabs", "aria-label": t("ad.tabs") },
      tabs.map(([key, label, badge, count]) => h("a", {
        href: "#/" + key, "aria-current": view === key ? "page" : null, dataset: { key: "tab-" + key },
      }, label, badge ? h("span", { class: "side-badge" }, String(badge)) : null, count ? h("span", { class: "tab-count" }, count) : null)),
    ),
  );
}

const subLabel = (sub) => { const s = subInfo(sub); return s ? kindLabel(s.kind) + " › " + s.label : sub; };

function slotCard(sl) {
  const ui = state.ui;
  const item = sl.code ? assets().find((a) => a.code === sl.code) : null;
  const open = ui.slotOpen === sl.id, edit = ui.slotEdit === sl.id, del = ui.slotDel === sl.id;
  const sd = ui.slotDraft || { name: sl.name, when: sl.when }; // ค่าที่กำลังแก้ (ยังไม่บันทึก ช่องจริงไม่เปลี่ยน)
  const cands = assets().filter((a) => a.sub === sl.sub && a.code !== sl.code);

  return h("article", { class: "slot" },
    h("div", { class: "slot-top" },
      h("div", { class: "slot-thumb" }, item ? thumb(item) : h("div", { class: "slot-empty" }, t("st.empty"))),
      h("div", { class: "slot-text" },
        edit ? [
          h("input", { class: "slot-name-input", "aria-label": t("st.name"), name: "slot-name", autocomplete: "off", value: sd.name, dataset: { key: "sl-name-" + sl.id }, onInput: (e) => { sd.name = e.target.value; } }),
          h("input", { class: "slot-when-input", "aria-label": t("st.when"), name: "slot-when", autocomplete: "off", value: sd.when, dataset: { key: "sl-when-" + sl.id }, onInput: (e) => { sd.when = e.target.value; } }),
        ] : [
          h("b", { class: "slot-name" }, sl.name),
          h("span", { class: "slot-when" }, sl.when + " · " + subLabel(sl.sub)),
        ],
        item
          ? h("span", { class: "slot-file" }, h("b", { translate: "no" }, item.code), " · " + item.name)
          : h("span", { class: "slot-file none" }, t("st.noFile")),
      ),
    ),
    h("div", { class: "slot-actions" },
      h("button", {
        class: "btn-small" + (open ? " on" : ""), type: "button", "aria-expanded": open ? "true" : "false", dataset: { key: "sl-open-" + sl.id },
        onClick: () => setUi({ slotOpen: open ? "" : sl.id, slotEdit: "", slotDel: "" }),
      }, item ? t("st.change") : t("st.choose")),
      h("button", {
        class: "btn-small", type: "button", dataset: { key: "sl-edit-" + sl.id },
        onClick: async () => {
          if (!edit) return setUi({ slotEdit: sl.id, slotDraft: { name: sl.name, when: sl.when }, slotOpen: "", slotDel: "" });
          const name = sd.name.trim() || sl.name;
          const ok = await saving(() => editSlot(sl.id, { name, when: sd.when }), t("st.toastEdit", { name }));
          if (ok && state.ui.slotEdit === sl.id) setUi({ slotEdit: "" });
        },
      }, edit ? t("st.done") : t("st.rename")),
      h("button", {
        class: "btn-small danger" + (del ? " armed" : ""), type: "button", dataset: { key: "sl-del-" + sl.id },
        onClick: () => {
          if (!del) return setUi({ slotDel: sl.id, slotOpen: "", slotEdit: "" });
          setUi({ slotDel: "" }); saving(() => deleteSlot(sl.id), t("st.toastDel", { name: sl.name }));
        },
      }, del ? t("st.deleteAgain") : t("st.delete")),
    ),
    open ? h("div", { class: "slot-pick" },
      h("span", { class: "pend-pick-label" }, t("st.pickFrom", { sub: subLabel(sl.sub) })),
      cands.length ? cands.map((c) => {
        const other = slots().find((x) => x.code === c.code);
        return h("div", { class: "slot-cand" },
          h("div", { class: "slot-cand-thumb" }, thumb(c)),
          h("span", { class: "slot-cand-name" }, h("b", { translate: "no" }, c.code), " · " + c.name),
          other
            ? h("span", { class: "slot-taken" }, t("st.taken", { name: other.name }))
            : h("button", {
                class: "btn btn-primary slot-use", type: "button", dataset: { key: "sl-use-" + c.code },
                onClick: () => { setUi({ slotOpen: "" }); saving(() => setSlotFile(sl.id, c.code), t("st.toastSet", { code: c.code, name: sl.name })); },
              }, t("st.use")),
        );
      }) : h("span", { class: "muted small" }, t("st.noCand", { sub: subInfo(sl.sub)?.label ?? "" })),
    ) : null,
  );
}

function newSlotForm() {
  const ns = state.ui.newSlot;
  const ready = !!ns.name.trim() && !!ns.sub;
  const make = async () => {
    if (!ready) return;
    let id = "";
    const def = { name: ns.name.trim(), when: ns.when.trim() || t("st.defaultWhen"), sub: ns.sub };
    const ok = await saving(async () => { id = await addSlot(def); }, t("st.toastNew", { name: def.name }));
    if (ok) setUi({ newSlot: null, slotOpen: id });
  };
  return h("section", { class: "slot-new", "aria-label": t("st.addAria") },
    h("div", { class: "slot-new-fields" },
      h("label", { class: "field" }, h("span", { class: "field-label" }, t("st.name")),
        h("input", { name: "new-slot-name", autocomplete: "off", placeholder: t("st.namePh"), value: ns.name, dataset: { key: "ns-name" }, onInput: (e) => { ns.name = e.target.value; setUi({}); } })),
      h("label", { class: "field" }, h("span", { class: "field-label" }, t("st.when")),
        h("input", { name: "new-slot-when", autocomplete: "off", placeholder: t("st.whenPh"), value: ns.when, dataset: { key: "ns-when" }, onInput: (e) => { ns.when = e.target.value; } })),
    ),
    h("div", { class: "up-group", role: "group", "aria-label": t("st.from") },
      h("span", { class: "field-label" }, t("st.from")),
      h("div", { class: "pill-list" }, SUBS.map((s) => h("button", {
        class: "pill", type: "button", "aria-pressed": ns.sub === s.sub ? "true" : "false", dataset: { key: "ns-sub-" + s.sub },
        onClick: () => { ns.sub = ns.sub === s.sub ? "" : s.sub; setUi({}); },
      }, s.label))),
    ),
    h("div", { class: "slot-new-foot" },
      h("span", { class: "muted small" }, ready ? t("st.ready") : t("st.notReady")),
      h("button", { class: "btn btn-secondary neutral", type: "button", dataset: { key: "ns-cancel" }, onClick: () => setUi({ newSlot: null }) }, t("st.cancel")),
      h("button", { class: "btn btn-primary", type: "button", disabled: !ready, dataset: { key: "ns-create" }, onClick: make }, t("st.create")),
    ),
  );
}

export function adminStandardPage() {
  return h("div", { class: "page-scroll" },
    h("div", { class: "simple-page" },
      adminHead("admin-std"),
      h("div", { class: "std-lead" },
        h("p", { class: "page-lead" }, t("st.lead")),
        h("button", {
          class: "btn btn-primary", type: "button", "aria-expanded": state.ui.newSlot ? "true" : "false", dataset: { key: "st-add" },
          onClick: () => setUi({ newSlot: state.ui.newSlot ? null : { name: "", when: "", sub: "" } }),
        }, t("st.add")),
      ),
      state.ui.newSlot ? newSlotForm() : null,
      h("div", { class: "slot-grid" }, slots().map(slotCard)),
    ),
  );
}
