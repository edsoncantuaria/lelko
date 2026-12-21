import type { Store } from "../core/store";
import { api } from "../core/api";
import { maskDocument } from "../core/format";
import { clientOptions, userOptions } from "../core/selectors";
import type { Row } from "../core/types";
import { commit, regimeOptions, str, opts } from "./shared";
import { generateObligations } from "./obligations";

export function openClient(s: Store, client?: Row) {
  const edit = !!client;
  s.openModal({
    title: s.t(edit ? "cl.edit" : "cl.new"),
    submit: s.t("common.save"),
    fields: [
      { key: "logo", label: s.t("cl.logo"), type: "photo" },
      { key: "name", label: s.t("cl.name"), type: "text", required: true },
      {
        key: "document",
        label: s.t("cl.document"),
        type: "document",
        half: true,
        hint: s.t("cl.documentHint"),
      },
      {
        key: "regime",
        label: s.t("cl.regime"),
        type: "select",
        options: regimeOptions(s),
        half: true,
        hint: s.t("cl.regimeHint"),
      },
      { key: "segment", label: s.t("cl.segment"), type: "text", half: true },
      {
        key: "responsibleId",
        label: s.t("common.responsible"),
        type: "select",
        options: userOptions(s),
        half: true,
      },
      { key: "email", label: s.t("cl.email"), type: "email", half: true },
      { key: "phone", label: s.t("cl.phone"), type: "text", half: true },
      {
        key: "contactName",
        label: s.t("cl.contact"),
        type: "text",
        half: true,
      },
      {
        key: "contactPhoto",
        label: s.t("cl.contactPhoto"),
        type: "photo",
        half: true,
      },
      { key: "notes", label: s.t("common.notes"), type: "textarea" },
    ],
    values: {
      logo: str(client?.["logo"]),
      name: str(client?.["name"]),
      document: maskDocument(str(client?.["document"])),
      regime: str(client?.["regime"] || "simples"),
      segment: str(client?.["segment"]),
      responsibleId: str(client?.["responsibleId"]),
      email: str(client?.["email"]),
      phone: str(client?.["phone"]),
      contactName: str(client?.["contactName"]),
      contactPhoto: str(client?.["contactPhoto"]),
      notes: str(client?.["notes"]),
    },
    run: async (v) => {
      if (edit)
        await commit(
          s,
          () => api(`/api/clients/${client["id"]}`, "PUT", v),
          "cl.saved",
        );
      else {
        await api("/api/clients", "POST", v);
        await s.reload();
        s.notify(s.t("cl.created", { name: v["name"] }), {
          label: s.t("ob.generateFor", { month: s.competenceText }),
          run: () => void generateObligations(s),
        });
      }
    },
  });
}

export function toggleClient(s: Store, client: Row) {
  const active = !client["active"];
  const run = () =>
    commit(
      s,
      () => api(`/api/clients/${client["id"]}/active`, "POST", { active }),
      active ? "cl.reactivated" : "cl.deactivated",
    );
  if (active) return void s.guard(run);
  s.ask({
    title: s.t("cl.deactivateTitle", { name: str(client["name"]) }),
    body: s.t("cl.deactivateBody"),
    confirm: s.t("cl.deactivate"),
    danger: true,
    run,
  });
}

export function openCertificate(s: Store, clientId = "") {
  s.openModal({
    title: s.t("cert.new"),
    intro: s.t("cert.noPassword"),
    submit: s.t("common.save"),
    fields: [
      {
        key: "clientId",
        label: s.t("common.client"),
        type: "select",
        options: clientOptions(s),
        required: true,
      },
      {
        key: "kind",
        label: s.t("cert.kind"),
        type: "select",
        options: opts(s, "certKind", ["A1", "A3", "e-CNPJ", "e-CPF", "outro"]),
        half: true,
      },
      { key: "issuer", label: s.t("cert.issuer"), type: "text", half: true },
      { key: "serial", label: s.t("cert.serial"), type: "text", half: true },
      { key: "holder", label: s.t("cert.holder"), type: "text", half: true },
      {
        key: "issuedAt",
        label: s.t("cert.issuedAt"),
        type: "date",
        half: true,
      },
      {
        key: "expiresAt",
        label: s.t("common.validUntil"),
        type: "date",
        half: true,
        required: true,
      },
      { key: "notes", label: s.t("common.notes"), type: "textarea" },
    ],
    values: {
      clientId,
      kind: "A1",
      issuer: "",
      serial: "",
      holder: "",
      issuedAt: "",
      expiresAt: "",
      notes: "",
    },
    run: (v) =>
      commit(s, () => api("/api/certificates", "POST", v), "cert.saved"),
  });
}

export function deleteCertificate(s: Store, row: Row) {
  s.ask({
    title: s.t("cert.deleteTitle"),
    body: s.t("cert.deleteBody", { name: str(row["clientName"]) }),
    confirm: s.t("common.delete"),
    danger: true,
    run: () =>
      commit(
        s,
        () => api(`/api/certificates/${row["id"]}`, "DELETE"),
        "cert.deleted",
      ),
  });
}
