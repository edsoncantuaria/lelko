import type { Store } from "../core/store";
import { api } from "../core/api";
import { documentErrorKey, maskDocument, onlyDigits } from "../core/format";
import { clientOptions, userOptions } from "../core/selectors";
import type { Row } from "../core/types";
import { commit, regimeOptions, str, opts } from "./shared";
import { generateObligations } from "./obligations";

const legacyDocument =
  (original: unknown) =>
  (value: string): string => {
    const before = onlyDigits(original);
    if (before && onlyDigits(value) === before) return "";
    return documentErrorKey(value);
  };

export function openClient(
  s: Store,
  client?: Row,
  onCreated?: (id: string) => void,
) {
  const edit = !!client;
  s.openModal({
    title: s.t(edit ? "cl.edit" : "cl.new"),
    submit: s.t("common.save"),
    fields: [
      {
        key: "name",
        label: s.t("cl.name"),
        type: "text",
        required: true,
      },
      {
        key: "document",
        label: s.t("cl.document"),
        type: "document",
        half: true,
        hint: s.t("cl.documentHint"),
        validate: edit ? legacyDocument(client?.["document"]) : undefined,
      },
      {
        key: "regime",
        label: s.t("cl.regime"),
        type: "select",
        options: regimeOptions(s),
        half: true,
        hint: s.t("cl.regimeHint"),
      },
      { key: "email", label: s.t("cl.email"), type: "email", half: true },
      { key: "phone", label: s.t("cl.phone"), type: "phone", half: true },
      {
        key: "responsibleId",
        label: s.t("common.responsible"),
        type: "select",
        optionsFn: () => userOptions(s),
        half: true,
      },
      {
        key: "logo",
        label: s.t("cl.logo"),
        type: "photo",
        more: true,
      },
      {
        key: "segment",
        label: s.t("cl.segment"),
        type: "text",
        half: true,
        more: true,
      },
      {
        key: "contactName",
        label: s.t("cl.contact"),
        type: "text",
        half: true,
        more: true,
      },
      {
        key: "contactPhoto",
        label: s.t("cl.contactPhoto"),
        type: "photo",
        half: true,
        more: true,
      },
      {
        key: "notes",
        label: s.t("common.notes"),
        type: "textarea",
        more: true,
      },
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
        const out = await api<{ id: string }>("/api/clients", "POST", v);
        await s.reload();
        s.notify(s.t("cl.created", { name: v["name"] }), {
          label: s.t("ob.generateFor", { month: s.competenceText }),
          run: () => void generateObligations(s),
        });
        onCreated?.(out.id);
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
  if (active)
    return void s.runOnce(`client.toggle:${client["id"]}`, async () => {
      await run();
    });
  s.ask({
    title: s.t("cl.deactivateTitle", { name: str(client["name"]) }),
    body: s.t("cl.deactivateBody"),
    confirm: s.t("cl.deactivate"),
    danger: true,
    run,
  });
}

export function openCertificate(
  s: Store,
  clientId = "",
  cert?: Row,
  onCreated?: (id: string) => void,
) {
  const edit = !!cert;
  s.openModal({
    title: s.t(edit ? "cert.edit" : "cert.new"),
    intro: s.t("cert.noPassword"),
    submit: s.t("common.save"),
    fields: [
      {
        key: "clientId",
        label: s.t("common.client"),
        type: "select",
        optionsFn: () => clientOptions(s),
        required: true,
        create: {
          label: s.t("cl.new"),
          run: (pick) => openClient(s, undefined, pick),
        },
      },
      {
        key: "kind",
        label: s.t("cert.kind"),
        type: "select",
        options: opts(s, "certKind", ["A1", "A3", "e-CNPJ", "e-CPF", "outro"]),
        half: true,
      },
      {
        key: "expiresAt",
        label: s.t("common.validUntil"),
        type: "date",
        required: true,
        half: true,
      },
      {
        key: "issuedAt",
        label: s.t("cert.issuedAt"),
        type: "date",
        half: true,
      },
      {
        key: "issuer",
        label: s.t("cert.issuer"),
        type: "text",
        half: true,
        more: true,
      },
      {
        key: "serial",
        label: s.t("cert.serial"),
        type: "text",
        half: true,
        more: true,
      },
      {
        key: "holder",
        label: s.t("cert.holder"),
        type: "text",
        half: true,
        more: true,
      },
      {
        key: "notes",
        label: s.t("common.notes"),
        type: "textarea",
        more: true,
      },
    ],
    values: {
      clientId: str(cert?.["clientId"] ?? clientId),
      kind: str(cert?.["kind"] || "A1"),
      issuer: str(cert?.["issuer"]),
      serial: str(cert?.["serial"]),
      holder: str(cert?.["holder"]),
      issuedAt: str(cert?.["issuedAt"]),
      expiresAt: str(cert?.["expiresAt"]),
      notes: str(cert?.["notes"]),
    },
    validate: (v): Record<string, string> => {
      const errors: Record<string, string> = {};
      if (v["issuedAt"] && v["expiresAt"] && v["expiresAt"] < v["issuedAt"])
        errors["expiresAt"] = "form.dateOrder";
      return errors;
    },
    run: async (v) => {
      if (edit) {
        await commit(
          s,
          () => api(`/api/certificates/${cert["id"]}`, "PUT", v),
          "common.saved",
        );
      } else {
        const out = await api<{ id: string }>("/api/certificates", "POST", v);
        await s.reload();
        s.notify(s.t("cert.saved"));
        onCreated?.(out.id);
      }
    },
  });
}

export function editCertificate(s: Store, row: Row) {
  openCertificate(s, str(row["clientId"]), row);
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
