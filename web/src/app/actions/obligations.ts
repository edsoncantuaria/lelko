import type { Store } from "../core/store";
import { api } from "../core/api";
import { dateText, moneyInput, todayIso } from "../core/format";
import { userOptions } from "../core/selectors";
import type { Row } from "../core/types";
import { clientField } from "./client-field";
import { commit, opts, parseMoney, str } from "./shared";

export async function generateObligations(s: Store, competence = s.competence) {
  return s.runOnce("obligations.generate", async () => {
    const out = await api<{ created: number }>(
      "/api/obligations/generate",
      "POST",
      { competence },
    );
    await s.reload();
    s.notify(
      out.created
        ? s.t("ob.generated", { n: out.created })
        : s.t("ob.nothingToGenerate"),
    );
  });
}

/** PUT da obrigação preservando o que não muda (o servidor substitui todos os campos). */
async function put(s: Store, o: Row, patch: Record<string, unknown>) {
  await api(`/api/obligations/${o["id"]}`, "PUT", {
    status: o["status"],
    responsibleId: str(o["responsibleId"]),
    protocol: str(o["protocol"]),
    amountCents: Number(o["amountCents"] ?? 0),
    notes: str(o["notes"]),
    deliveredAt: str(o["deliveredAt"]),
    dueDate: str(o["dueDate"]),
    ...patch,
  });
}
const label = (o: Row) => `${str(o["name"])} · ${str(o["clientName"])}`;

export const startObligation = (s: Store, o: Row) =>
  s.runOnce(`ob.start:${o["id"]}`, async () => {
    await commit(s, () => put(s, o, { status: "em_andamento" }), "ob.started");
  });

export function reopenObligation(s: Store, o: Row) {
  return s.runOnce(`ob.reopen:${o["id"]}`, async () => {
    await commit(
      s,
      () => put(s, o, { status: "pendente", deliveredAt: "", protocol: "" }),
      "ob.reopened",
    );
  });
}

export function deliverObligation(s: Store, o: Row) {
  s.openModal({
    title: s.t("ob.deliverTitle"),
    intro: label(o),
    submit: s.t("ob.deliver"),
    fields: [
      {
        key: "protocol",
        label: s.t("ob.protocol"),
        type: "text",
        required: true,
        hint: s.t("ob.protocolHint"),
      },
      {
        key: "deliveredAt",
        label: s.t("ob.deliveredAt"),
        type: "date",
        half: true,
      },
      { key: "amount", label: s.t("ob.amount"), type: "money", half: true },
    ],
    values: {
      protocol: str(o["protocol"]),
      deliveredAt: todayIso(),
      amount: o["amountCents"] ? moneyInput(o["amountCents"]) : "",
    },
    run: (v) =>
      commit(
        s,
        () =>
          put(s, o, {
            status: "entregue",
            protocol: v["protocol"],
            deliveredAt: v["deliveredAt"] || todayIso(),
            amountCents: parseMoney(v["amount"] ?? ""),
          }),
        "ob.delivered",
      ),
  });
}

export function rescheduleObligation(s: Store, o: Row) {
  s.openModal({
    title: s.t("ob.rescheduleTitle"),
    intro: `${label(o)} · ${s.t("ob.currentDue", { date: dateText(s.lang, o["dueDate"]) })}`,
    submit: s.t("ob.reschedule"),
    fields: [
      { key: "dueDate", label: s.t("ob.newDue"), type: "date", required: true },
    ],
    values: { dueDate: str(o["dueDate"]) },
    run: (v) =>
      commit(s, () => put(s, o, { dueDate: v["dueDate"] }), "ob.rescheduled"),
  });
}

export function waiveObligation(
  s: Store,
  o: Row,
  status: "dispensada" | "cancelada",
) {
  s.ask({
    title: s.t(status === "dispensada" ? "ob.waiveTitle" : "ob.cancelTitle"),
    body: s.t(status === "dispensada" ? "ob.waiveBody" : "ob.cancelBody", {
      name: label(o),
    }),
    confirm: s.t(status === "dispensada" ? "ob.waive" : "ob.cancel"),
    danger: status === "cancelada",
    run: () =>
      commit(
        s,
        () => put(s, o, { status }),
        status === "dispensada" ? "ob.waived" : "ob.canceled",
      ),
  });
}

export function deleteObligation(s: Store, o: Row) {
  s.ask({
    title: s.t("ob.deleteTitle"),
    body: s.t("ob.deleteBody", { name: label(o) }),
    confirm: s.t("common.delete"),
    danger: true,
    run: () =>
      commit(
        s,
        () => api(`/api/obligations/${o["id"]}`, "DELETE"),
        "ob.deleted",
      ),
  });
}

/** Edição completa (situação, vencimento, responsável, valor, notas). */
export function editObligation(s: Store, o: Row) {
  s.openModal({
    title: s.t("ob.edit"),
    intro: label(o),
    submit: s.t("common.save"),
    fields: [
      {
        key: "status",
        label: s.t("common.status"),
        type: "select",
        options: opts(s, "obStatus", [
          "pendente",
          "em_andamento",
          "entregue",
          "dispensada",
          "cancelada",
        ]),
        half: true,
      },
      {
        key: "dueDate",
        label: s.t("ob.due"),
        type: "date",
        half: true,
        required: true,
      },
      {
        key: "protocol",
        label: s.t("ob.protocol"),
        type: "text",
        half: true,
        more: true,
      },
      {
        key: "deliveredAt",
        label: s.t("ob.deliveredAt"),
        type: "date",
        half: true,
        more: true,
      },
      {
        key: "responsibleId",
        label: s.t("common.responsible"),
        type: "select",
        optionsFn: () => userOptions(s),
        half: true,
        more: true,
      },
      {
        key: "amount",
        label: s.t("ob.amount"),
        type: "money",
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
      status: str(o["status"]),
      dueDate: str(o["dueDate"]),
      protocol: str(o["protocol"]),
      deliveredAt: str(o["deliveredAt"]),
      responsibleId: str(o["responsibleId"]),
      amount: o["amountCents"] ? moneyInput(o["amountCents"]) : "",
      notes: str(o["notes"]),
    },
    validate: (v): Record<string, string> => {
      const errors: Record<string, string> = {};
      if (v["status"] === "entregue" && !String(v["protocol"] || "").trim())
        errors["protocol"] = "ob.protocolRequired";
      return errors;
    },
    run: (v) =>
      commit(
        s,
        () =>
          put(s, o, {
            status: v["status"],
            dueDate: v["dueDate"],
            protocol: v["protocol"],
            deliveredAt: v["deliveredAt"],
            responsibleId: v["responsibleId"],
            amountCents: parseMoney(v["amount"] ?? ""),
            notes: v["notes"],
          }),
        "common.saved",
      ),
  });
}

export function newObligation(s: Store, clientId = "") {
  s.openModal({
    title: s.t("ob.new"),
    intro: s.t("ob.newIntro"),
    submit: s.t("common.save"),
    fields: [
      clientField(s),
      {
        key: "code",
        label: s.t("ob.code"),
        type: "text",
        half: true,
        required: true,
      },
      {
        key: "name",
        label: s.t("ob.name"),
        type: "text",
        half: true,
        required: true,
      },
      {
        key: "competence",
        label: s.t("common.competence"),
        type: "month",
        half: true,
        required: true,
      },
      {
        key: "dueDate",
        label: s.t("ob.due"),
        type: "date",
        half: true,
        required: true,
      },
      {
        key: "responsibleId",
        label: s.t("common.responsible"),
        type: "select",
        optionsFn: () => userOptions(s),
        half: true,
        more: true,
      },
      {
        key: "amount",
        label: s.t("ob.amount"),
        type: "money",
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
      clientId,
      code: "",
      name: "",
      competence: s.competence,
      dueDate: "",
      responsibleId: "",
      amount: "",
      notes: "",
    },
    run: (v) =>
      commit(
        s,
        () =>
          api("/api/obligations", "POST", {
            ...v,
            amountCents: parseMoney(v["amount"] ?? ""),
          }),
        "ob.created",
      ),
  });
}

export function sendReminders(s: Store) {
  return s.runOnce("reminders.send", async () => {
    const out = await api<{ sent: number; obligations: number }>(
      "/api/reminders/send",
      "POST",
      {},
    );
    s.notify(s.t("ob.remindersSent", { n: out.sent, o: out.obligations }));
  });
}
