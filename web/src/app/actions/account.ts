import type { Store } from "../core/store";
import { api, downloadFile } from "../core/api";
import { documentErrorKey, onlyDigits } from "../core/format";
import type { Row } from "../core/types";
import { commit, parseMoney, roleOptions, str } from "./shared";

const legacyDocument =
  (original: unknown) =>
  (value: string): string => {
    const before = onlyDigits(original);
    if (before && onlyDigits(value) === before) return "";
    return documentErrorKey(value);
  };

export function openUser(s: Store, user?: Row) {
  s.openModal({
    title: s.t(user ? "acc.editUser" : "acc.addUser"),
    submit: s.t("common.save"),
    fields: [
      { key: "name", label: s.t("common.name"), type: "text", required: true },
      ...(user
        ? []
        : [
            {
              key: "email",
              label: s.t("auth.email"),
              type: "email" as const,
              required: true,
              half: true,
            },
            {
              key: "password",
              label: s.t("auth.password"),
              type: "password" as const,
              required: true,
              half: true,
              hint: s.t("auth.passwordHint"),
              validate: (v: string) =>
                v.length >= 8 ? "" : "auth.errPasswordShort",
            },
          ]),
      {
        key: "role",
        label: s.t("acc.role"),
        type: "select",
        options: roleOptions(s),
        half: true,
      },
      ...(user
        ? [
            {
              key: "active",
              label: s.t("common.status"),
              type: "select" as const,
              half: true,
              options: [
                { value: "1", label: s.t("acc.active") },
                { value: "0", label: s.t("acc.inactive") },
              ],
            },
          ]
        : []),
      {
        key: "photo",
        label: s.t("acc.photo"),
        type: "photo",
        more: true,
      },
    ],
    values: {
      photo: str(user?.["photo"]),
      name: str(user?.["name"]),
      email: "",
      password: "",
      role: str(user?.["role"] || "contador"),
      active: user?.["active"] === false || user?.["active"] === 0 ? "0" : "1",
    },
    run: (v) =>
      commit(
        s,
        () =>
          user
            ? api(`/api/team/${user["id"]}`, "PUT", {
                name: v["name"],
                role: v["role"],
                photo: v["photo"],
                active: v["active"] === "1",
              })
            : api("/api/team", "POST", {
                name: v["name"],
                email: v["email"],
                password: v["password"],
                role: v["role"],
                photo: v["photo"],
              }),
        "acc.userSaved",
      ),
  });
}

export function openFirm(s: Store) {
  s.openModal({
    title: s.t("acc.editFirm"),
    submit: s.t("common.save"),
    fields: [
      {
        key: "name",
        label: s.t("auth.firmName"),
        type: "text",
        required: true,
      },
      {
        key: "document",
        label: s.t("cl.document"),
        type: "document",
        validate: legacyDocument(s.firm["document"]),
      },
      {
        key: "logo",
        label: s.t("acc.firmLogo"),
        type: "photo",
        more: true,
      },
    ],
    values: {
      logo: str(s.firm["logo"]),
      name: str(s.firm["name"]),
      document: str(s.firm["document"]),
    },
    run: async (v) => {
      await commit(s, () => api("/api/firm", "PUT", v), "acc.firmSaved");
      await s.refreshMe();
    },
  });
}

export function createBillingCharge(
  s: Store,
  form: {
    plan: string;
    provider: string;
    amount: string;
    installments: string;
  },
) {
  return s.runOnce("billing.charge", async () => {
    const amountCents = parseMoney(form.amount);
    if (!form.plan) throw new Error(s.t("form.required"));
    if (amountCents < 100) throw new Error(s.t("form.minMoney"));
    const installments = Number(form.installments);
    if (
      !Number.isInteger(installments) ||
      installments < 1 ||
      installments > 12
    )
      throw new Error(s.t("form.number"));
    await api("/api/billing/charge", "POST", {
      plan: form.plan,
      provider: form.provider,
      amountCents,
      installments,
    });
    await s.reload();
    s.notify(s.t("acc.chargeCreated"));
  });
}

export const EXPORTS = [
  "clientes",
  "obrigacoes",
  "tarefas",
  "documentos",
  "contratos",
  "honorarios",
  "recibos",
  "certidoes",
  "certificados",
] as const;
export const exportCsv = (s: Store, kind: string) =>
  s.runOnce(`export.${kind}`, async () => {
    await downloadFile(`/api/export/${kind}`, `lelko-${kind}.csv`);
  });
export const exportBackup = (s: Store, files: boolean) =>
  s.runOnce(`export.backup.${files}`, async () => {
    await downloadFile(
      `/api/export/backup${files ? "?files=1" : ""}`,
      "lelko-backup.json",
    );
  });
