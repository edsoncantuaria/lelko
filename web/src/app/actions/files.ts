import type { Store } from "../core/store";
import { api, saveBlob } from "../core/api";
import { clientOptions } from "../core/selectors";
import type { Row } from "../core/types";
import { commit, opts, str } from "./shared";

/** Baixa o anexo (data URL) de documento ou certidão. */
export function downloadAttachment(
  s: Store,
  kind: "documents" | "certidoes",
  row: Row,
) {
  return s.guard(async () => {
    const out = await api<{ name: string; data: string }>(
      `/api/${kind}/${row["id"]}/download`,
    );
    const blob = await (await fetch(out.data)).blob();
    saveBlob(blob, out.name || "documento");
  });
}

export function openDocument(s: Store) {
  s.openModal({
    title: s.t("doc.new"),
    submit: s.t("doc.attach"),
    fields: [
      {
        key: "clientId",
        label: s.t("common.client"),
        type: "select",
        options: clientOptions(s),
        required: true,
      },
      {
        key: "category",
        label: s.t("doc.category"),
        type: "select",
        options: opts(s, "docCat", [
          "fiscal",
          "contabil",
          "folha",
          "societario",
          "certidao",
          "outros",
        ]),
        half: true,
      },
      {
        key: "competence",
        label: s.t("common.competence"),
        type: "month",
        half: true,
      },
      {
        key: "data",
        label: s.t("doc.file"),
        type: "file",
        required: true,
        hint: s.t("file.fileHint"),
      },
      { key: "name", label: s.t("doc.name"), type: "text", required: true },
    ],
    values: {
      clientId: "",
      category: "fiscal",
      competence: s.competence,
      data: "",
      dataName: "",
      name: "",
    },
    run: (v) =>
      commit(s, () => api("/api/documents", "POST", v), "doc.attached"),
  });
}

export function deleteDocument(s: Store, row: Row) {
  s.ask({
    title: s.t("doc.deleteTitle"),
    body: s.t("doc.deleteBody", { name: str(row["name"]) }),
    confirm: s.t("common.delete"),
    danger: true,
    run: () =>
      commit(
        s,
        () => api(`/api/documents/${row["id"]}`, "DELETE"),
        "doc.deleted",
      ),
  });
}

export function openCertidao(s: Store) {
  s.openModal({
    title: s.t("ctd.new"),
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
        label: s.t("ctd.kind"),
        type: "select",
        options: opts(s, "ctdKind", [
          "federal",
          "estadual",
          "municipal",
          "fgts",
          "trabalhista",
          "falencia",
        ]),
        half: true,
      },
      { key: "number", label: s.t("ctd.number"), type: "text", half: true },
      { key: "issuedAt", label: s.t("ctd.issuedAt"), type: "date", half: true },
      {
        key: "expiresAt",
        label: s.t("common.validUntil"),
        type: "date",
        half: true,
        required: true,
      },
      {
        key: "data",
        label: s.t("ctd.file"),
        type: "file",
        hint: s.t("file.fileHint"),
      },
    ],
    values: {
      clientId: "",
      kind: "federal",
      number: "",
      issuedAt: "",
      expiresAt: "",
      data: "",
      dataName: "",
    },
    run: (v) => commit(s, () => api("/api/certidoes", "POST", v), "ctd.saved"),
  });
}

export function deleteCertidao(s: Store, row: Row) {
  s.ask({
    title: s.t("ctd.deleteTitle"),
    body: s.t("ctd.deleteBody", { name: str(row["clientName"]) }),
    confirm: s.t("common.delete"),
    danger: true,
    run: () =>
      commit(
        s,
        () => api(`/api/certidoes/${row["id"]}`, "DELETE"),
        "ctd.deleted",
      ),
  });
}
