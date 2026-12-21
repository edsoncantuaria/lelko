import type { Store } from "../core/store";
import { api, downloadFile } from "../core/api";
import type { Row } from "../core/types";
import { commit, parseMoney, roleOptions, str } from "./shared";

export function openUser(s: Store, user?: Row) {
  s.openModal({
    title: s.t(user ? "acc.editUser" : "acc.addUser"),
    submit: s.t("common.save"),
    fields: [
      { key: "photo", label: s.t("acc.photo"), type: "photo" },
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
            : api("/api/team", "POST", v),
        "acc.userSaved",
      ),
  });
}

export function openFirm(s: Store) {
  s.openModal({
    title: s.t("acc.editFirm"),
    submit: s.t("common.save"),
    fields: [
      { key: "logo", label: s.t("acc.firmLogo"), type: "photo" },
      {
        key: "name",
        label: s.t("auth.firmName"),
        type: "text",
        required: true,
      },
      { key: "document", label: s.t("cl.document"), type: "document" },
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
  return s.guard(async () => {
    await api("/api/billing/charge", "POST", {
      plan: form.plan,
      provider: form.provider,
      amountCents: parseMoney(form.amount),
      installments: Number(form.installments),
    });
    await s.reload();
    s.notify(s.t("acc.chargeCreated"));
  });
}

export const EXPORTS = [
  "clientes",
  "obrigacoes",
  "tarefas",
  "honorarios",
  "recibos",
  "certidoes",
  "certificados",
] as const;
export const exportCsv = (s: Store, kind: string) =>
  s.guard(() => downloadFile(`/api/export/${kind}`, `lelko-${kind}.csv`));
export const exportBackup = (s: Store, files: boolean) =>
  s.guard(() =>
    downloadFile(
      `/api/export/backup${files ? "?files=1" : ""}`,
      "lelko-backup.json",
    ),
  );
