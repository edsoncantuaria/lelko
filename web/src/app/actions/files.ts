import type { Store } from "../core/store";
import { api, saveBlob } from "../core/api";
import type { Row } from "../core/types";
import { clientField } from "./client-field";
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

export function openDocument(s: Store, clientId = "", row?: Row) {
  const edit = !!row;
  s.openModal({
    title: s.t(edit ? "doc.edit" : "doc.new"),
    submit: s.t(edit ? "common.save" : "doc.attach"),
    fields: [
      clientField(s),
      {
        key: "name",
        label: s.t("doc.name"),
        type: "text",
        required: true,
        more: false,
      },
      ...(edit
        ? []
        : ([
            {
              key: "data",
              label: s.t("doc.file"),
              type: "file",
              required: true,
              hint: s.t("file.fileHint"),
            },
          ] as const)),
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
        more: true,
      },
      {
        key: "competence",
        label: s.t("common.competence"),
        type: "month",
        half: true,
        more: true,
      },
    ],
    values: {
      clientId: str(row?.["clientId"] ?? clientId),
      category: str(row?.["category"] || "fiscal"),
      competence: str(row?.["competence"] ?? s.competence),
      data: "",
      dataName: "",
      name: str(row?.["name"]),
    },
    run: async (v) => {
      if (edit)
        await commit(
          s,
          () => api(`/api/documents/${row["id"]}`, "PUT", v),
          "common.saved",
        );
      else
        await commit(s, () => api("/api/documents", "POST", v), "doc.attached");
    },
  });
}

export function editDocument(s: Store, row: Row) {
  openDocument(s, str(row["clientId"]), row);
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

export function openCertidao(s: Store, clientId = "", row?: Row) {
  const edit = !!row;
  s.openModal({
    title: s.t(edit ? "ctd.edit" : "ctd.new"),
    submit: s.t("common.save"),
    fields: [
      clientField(s),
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
      {
        key: "number",
        label: s.t("ctd.number"),
        type: "text",
        half: true,
      },
      {
        key: "expiresAt",
        label: s.t("common.validUntil"),
        type: "date",
        half: true,
        required: true,
      },
      {
        key: "issuedAt",
        label: s.t("ctd.issuedAt"),
        type: "date",
        half: true,
        more: true,
      },
      {
        key: "data",
        label: s.t("ctd.file"),
        type: "file",
        hint: s.t("file.fileHint"),
        more: true,
      },
    ],
    values: {
      clientId: str(row?.["clientId"] ?? clientId),
      kind: str(row?.["kind"] || "federal"),
      number: str(row?.["number"]),
      issuedAt: str(row?.["issuedAt"]),
      expiresAt: str(row?.["expiresAt"]),
      data: "",
      dataName: str(row?.["dataName"]),
    },
    validate: (v): Record<string, string> => {
      const errors: Record<string, string> = {};
      if (v["issuedAt"] && v["expiresAt"] && v["expiresAt"] < v["issuedAt"])
        errors["expiresAt"] = "form.dateOrder";
      return errors;
    },
    run: async (v) => {
      if (edit)
        await commit(
          s,
          () => api(`/api/certidoes/${row["id"]}`, "PUT", v),
          "common.saved",
        );
      else await commit(s, () => api("/api/certidoes", "POST", v), "ctd.saved");
    },
  });
}

export function editCertidao(s: Store, row: Row) {
  openCertidao(s, str(row["clientId"]), row);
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
