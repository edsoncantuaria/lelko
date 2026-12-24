import type { Store } from "./store";
import type { Option, Row } from "./types";

export type StateTone = "ok" | "late" | "warn" | "open" | "off";
export interface StateInfo {
  label: string;
  icon: string;
  tone: StateTone;
}

/** Cada situação tem forma (ícone) e cor: nunca só cor. */
export const STATES: Record<string, StateInfo> = {
  entregue: { label: "st.delivered", icon: "check-circle", tone: "ok" },
  entregue_atrasada: {
    label: "st.deliveredLate",
    icon: "check-circle",
    tone: "warn",
  },
  atrasada: { label: "st.late", icon: "alert", tone: "late" },
  pendente: { label: "st.pending", icon: "circle", tone: "open" },
  em_andamento: { label: "st.inProgress", icon: "dashed", tone: "open" },
  dispensada: { label: "st.waived", icon: "minus", tone: "off" },
  cancelada: { label: "st.canceled", icon: "ban", tone: "off" },
  aberta: { label: "st.open", icon: "circle", tone: "open" },
  concluida: { label: "st.done", icon: "check-circle", tone: "ok" },
  recebido: { label: "st.received", icon: "check-circle", tone: "ok" },
  aberto: { label: "st.open", icon: "circle", tone: "open" },
  vencido: { label: "st.overdue", icon: "alert", tone: "late" },
  parcial: { label: "st.partial", icon: "dashed", tone: "warn" },
  parcial_vencido: { label: "st.partialOverdue", icon: "alert", tone: "late" },
  valida: { label: "st.valid", icon: "check-circle", tone: "ok" },
  vencendo: { label: "st.expiring", icon: "alert", tone: "warn" },
  vencida: { label: "st.expired", icon: "alert", tone: "late" },
};
export const stateInfo = (state: unknown): StateInfo =>
  STATES[String(state)] ?? STATES["pendente"];

export const isOpenObligation = (o: Row) =>
  ["pendente", "em_andamento", "atrasada"].includes(String(o["state"]));
export const isDoneObligation = (o: Row) =>
  ["entregue", "entregue_atrasada", "dispensada"].includes(String(o["state"]));

export function alerts(s: Store): Row[] {
  const rows: Row[] = [
    ...s.certificates
      .filter((c) => c["state"] !== "valida")
      .map((c): Row => ({ ...c, alertKind: "certificado" })),
    ...s.certidoes
      .filter((c) => c["state"] !== "valida")
      .map((c): Row => ({ ...c, alertKind: "certidao" })),
  ];
  return rows.sort((a, b) => Number(a["daysLeft"]) - Number(b["daysLeft"]));
}

export function competenceObligations(s: Store): Row[] {
  return s.obligations.filter((o) => o["competence"] === s.competence);
}

export interface Counters {
  mesa: number;
  calendario: number;
  tarefas: number;
  clientes: number;
  certidoes: number;
  certificados: number;
  honorarios: number;
}
export function counters(s: Store): Counters {
  return {
    mesa: competenceObligations(s).filter(isOpenObligation).length,
    calendario: s.obligations.filter((o) => o["state"] === "atrasada").length,
    tarefas: s.tasks.filter((t) =>
      ["aberta", "em_andamento"].includes(String(t["status"])),
    ).length,
    clientes: s.clients.filter((c) => c["active"]).length,
    certidoes: s.certidoes.filter((c) => c["state"] !== "valida").length,
    certificados: s.certificates.filter((c) => c["state"] !== "valida").length,
    honorarios: s.feeCharges.filter((c) =>
      ["vencido", "parcial_vencido"].includes(String(c["status"])),
    ).length,
  };
}

export const clientOptions = (s: Store): Option[] =>
  s.clients
    .filter((c) => c["active"])
    .map((c) => ({ value: String(c["id"]), label: String(c["name"]) }));
export const userOptions = (s: Store): Option[] => [
  { value: "", label: "—" },
  ...s.users.map((u) => ({
    value: String(u["id"]),
    label:
      String(u["name"]) + (u["active"] ? "" : s.t("common.inactiveSuffix")),
  })),
];
export const matches = (q: string, ...parts: unknown[]) =>
  !q ||
  parts.some((p) =>
    String(p ?? "")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
export const clientById = (s: Store, id: unknown) =>
  s.clients.find((c) => c["id"] === id);
