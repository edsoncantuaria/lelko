import type { Store } from "../core/store";
import { api, downloadFile } from "../core/api";
import { dateText, money, moneyInput } from "../core/format";
import { clientOptions } from "../core/selectors";
import type { Row } from "../core/types";
import { commit, parseMoney, str } from "./shared";

export function generateFees(s: Store) {
  return s.guard(async () => {
    const out = await api<{ created: number }>("/api/fees/generate", "POST", {
      competence: s.competence,
    });
    await s.reload();
    s.notify(
      out.created
        ? s.t("fee.generated", { n: out.created })
        : s.t("fee.nothingToGenerate"),
    );
  });
}

export function openContract(s: Store, contract?: Row, clientId = "") {
  s.openModal({
    title: s.t(contract ? "fee.editContract" : "fee.newContract"),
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
        key: "amount",
        label: s.t("fee.monthly"),
        type: "money",
        half: true,
        required: true,
        minMoney: 100,
      },
      {
        key: "dueDay",
        label: s.t("fee.dueDay"),
        type: "number",
        half: true,
        hint: s.t("fee.dueDayHint"),
      },
      {
        key: "startedAt",
        label: s.t("fee.startedAt"),
        type: "date",
        half: true,
      },
      {
        key: "readjustPercent",
        label: s.t("fee.readjustPercent"),
        type: "number",
        half: true,
      },
    ],
    values: {
      clientId: str(contract?.["clientId"] ?? clientId),
      amount: contract ? moneyInput(contract["monthlyCents"]) : "",
      dueDay: str(contract?.["dueDay"] ?? 10),
      startedAt: str(contract?.["startedAt"]),
      readjustPercent: str(contract?.["readjustPercent"] ?? 0),
    },
    run: (v) =>
      commit(
        s,
        () =>
          api("/api/fees/contracts", "POST", {
            clientId: v["clientId"],
            monthlyCents: parseMoney(v["amount"]),
            dueDay: Number(v["dueDay"] || 10),
            startedAt: v["startedAt"],
            readjustPercent: Number(v["readjustPercent"] || 0),
            readjustAt: "",
          }),
        "fee.contractSaved",
      ),
  });
}

export function openReadjust(s: Store, contract: Row) {
  s.openModal({
    title: s.t("fee.readjust"),
    intro: s.t("fee.readjustIntro", { name: str(contract["clientName"]) }),
    submit: s.t("fee.applyReadjust"),
    fields: [
      {
        key: "percent",
        label: s.t("fee.readjustPercent"),
        type: "number",
        required: true,
      },
    ],
    values: { percent: str(contract["readjustPercent"] || "") },
    run: (v) =>
      commit(
        s,
        () =>
          api(`/api/fees/contracts/${contract["id"]}/readjust`, "POST", {
            percent: Number(v["percent"]),
          }),
        "fee.readjusted",
      ),
  });
}

export const openReceipt = (id: unknown) =>
  window.open(`/api/fees/payments/${id}/receipt`, "_blank", "noopener");
export const downloadReceipt = (s: Store, id: unknown) =>
  s.guard(() =>
    downloadFile(`/api/fees/payments/${id}/receipt?download=1`, "recibo.html"),
  );

export function openPay(s: Store, charge: Row) {
  s.openModal({
    title: s.t("fee.receive"),
    intro: s.t("fee.receiveIntro", {
      name: str(charge["clientName"]),
      balance: money(s.lang, charge["balanceCents"]),
    }),
    submit: s.t("fee.registerPayment"),
    fields: [
      {
        key: "amount",
        label: s.t("fee.amountReceived"),
        type: "money",
        required: true,
        minMoney: 1,
        hint: s.t("fee.partialHint"),
      },
    ],
    values: { amount: moneyInput(charge["balanceCents"]) },
    run: async (v) => {
      const out = await api<{ paymentId: string; balanceCents: number }>(
        `/api/fees/charges/${charge["id"]}/pay`,
        "POST",
        {
          amountCents: parseMoney(v["amount"]),
        },
      );
      await s.reload();
      s.notify(
        s.t(out.balanceCents ? "fee.partialReceived" : "fee.fullReceived"),
        {
          label: s.t("fee.openReceipt"),
          run: () => openReceipt(out.paymentId),
        },
      );
    },
  });
}

export function cancelCharge(s: Store, charge: Row) {
  s.openModal({
    title: s.t("fee.cancelTitle"),
    intro: s.t(
      Number(charge["paidCents"]) ? "fee.cancelBodyPartial" : "fee.cancelBody",
      {
        name: str(charge["clientName"]),
        date: dateText(s.lang, charge["dueDate"]),
      },
    ),
    submit: s.t("fee.cancelCharge"),
    danger: true,
    fields: [{ key: "reason", label: s.t("fee.reason"), type: "text" }],
    values: { reason: "" },
    run: (v) =>
      commit(
        s,
        () =>
          api(`/api/fees/charges/${charge["id"]}/cancel`, "POST", {
            reason: v["reason"],
          }),
        "fee.canceled",
      ),
  });
}

export const reopenCharge = (s: Store, charge: Row) =>
  s.guard(() =>
    commit(
      s,
      () => api(`/api/fees/charges/${charge["id"]}/reopen`, "POST", {}),
      "fee.reopened",
    ),
  );
