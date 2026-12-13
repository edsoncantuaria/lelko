import { HttpError } from "./util.js";

export const PLANS = [
  {
    key: "essencial",
    name: "Essencial",
    priceCents: 14900,
    maxClients: 30,
    maxUsers: 3,
  },
  {
    key: "escritorio",
    name: "Escritório",
    priceCents: 29900,
    maxClients: 120,
    maxUsers: 10,
  },
  {
    key: "rede",
    name: "Rede",
    priceCents: 59900,
    maxClients: 500,
    maxUsers: 40,
  },
] as const;
export type PlanKey = (typeof PLANS)[number]["key"];
export const planOf = (key: string) =>
  PLANS.find((p) => p.key === key) ?? PLANS[0];

export function splitInstallments(
  amountCents: number,
  installments: number,
): number[] {
  if (!Number.isInteger(installments) || installments < 1 || installments > 12)
    throw new HttpError(400, "Eu parcelo de 1 a 12 vezes.");
  if (!Number.isInteger(amountCents) || amountCents < 100)
    throw new HttpError(400, "Eu cobro a partir de R$ 1,00.");
  const base = Math.floor(amountCents / installments);
  const rest = amountCents - base * installments;
  return Array.from(
    { length: installments },
    (_, i) => base + (i < rest ? 1 : 0),
  );
}

export const REGIMES = ["mei", "simples", "presumido", "real"] as const;
export type Regime = (typeof REGIMES)[number];
export const OBLIGATION_STATUSES = [
  "pendente",
  "em_andamento",
  "entregue",
  "dispensada",
] as const;
export const TASK_STATUSES = ["aberta", "em_andamento", "concluida"] as const;
export const CERTIDAO_KINDS = [
  "federal",
  "estadual",
  "municipal",
  "fgts",
  "trabalhista",
  "falencia",
] as const;
export const DOC_CATEGORIES = [
  "fiscal",
  "contabil",
  "folha",
  "societario",
  "certidao",
  "outros",
] as const;

export interface ObligationTemplate {
  code: string;
  name: string;
  /** meses após a competência em que vence */
  dueMonthOffset: number;
  dueDay: number;
  /** só gera nestas competências (mês 1-12); vazio = todo mês */
  onlyMonths?: number[];
  /** competência anual: vence no ano seguinte, neste mês/dia */
  annualDue?: { month: number; day: number };
}

/** Catálogo por regime. Vencimento em dia útil é conferido por quem entrega;
 *  aqui eu gero a data-base do calendário federal mais comum. */
export const OBLIGATIONS_BY_REGIME: Record<Regime, ObligationTemplate[]> = {
  mei: [
    { code: "DAS-MEI", name: "DAS-MEI", dueMonthOffset: 1, dueDay: 20 },
    {
      code: "DASN-SIMEI",
      name: "DASN-SIMEI (anual)",
      dueMonthOffset: 0,
      dueDay: 31,
      onlyMonths: [12],
      annualDue: { month: 5, day: 31 },
    },
  ],
  simples: [
    {
      code: "DAS",
      name: "DAS — Simples Nacional",
      dueMonthOffset: 1,
      dueDay: 20,
    },
    { code: "DCTFWEB", name: "DCTFWeb", dueMonthOffset: 1, dueDay: 15 },
    { code: "ESOCIAL", name: "Folha e eSocial", dueMonthOffset: 1, dueDay: 15 },
    { code: "EFD-REINF", name: "EFD-Reinf", dueMonthOffset: 1, dueDay: 15 },
    { code: "FGTS", name: "FGTS Digital", dueMonthOffset: 1, dueDay: 20 },
    {
      code: "DEFIS",
      name: "DEFIS (anual)",
      dueMonthOffset: 0,
      dueDay: 31,
      onlyMonths: [12],
      annualDue: { month: 3, day: 31 },
    },
  ],
  presumido: [
    {
      code: "PIS-COFINS",
      name: "DARF PIS/COFINS",
      dueMonthOffset: 1,
      dueDay: 25,
    },
    { code: "DCTFWEB", name: "DCTFWeb", dueMonthOffset: 1, dueDay: 15 },
    { code: "ESOCIAL", name: "Folha e eSocial", dueMonthOffset: 1, dueDay: 15 },
    { code: "EFD-REINF", name: "EFD-Reinf", dueMonthOffset: 1, dueDay: 15 },
    { code: "FGTS", name: "FGTS Digital", dueMonthOffset: 1, dueDay: 20 },
    {
      code: "EFD-CONTRIB",
      name: "EFD Contribuições",
      dueMonthOffset: 2,
      dueDay: 10,
    },
    {
      code: "EFD-ICMS-IPI",
      name: "EFD ICMS/IPI",
      dueMonthOffset: 1,
      dueDay: 20,
    },
    {
      code: "IRPJ-CSLL",
      name: "IRPJ/CSLL trimestral",
      dueMonthOffset: 1,
      dueDay: 30,
      onlyMonths: [3, 6, 9, 12],
    },
    {
      code: "ECD",
      name: "SPED ECD (anual)",
      dueMonthOffset: 0,
      dueDay: 31,
      onlyMonths: [12],
      annualDue: { month: 5, day: 31 },
    },
    {
      code: "ECF",
      name: "SPED ECF (anual)",
      dueMonthOffset: 0,
      dueDay: 31,
      onlyMonths: [12],
      annualDue: { month: 7, day: 31 },
    },
  ],
  real: [
    {
      code: "PIS-COFINS",
      name: "DARF PIS/COFINS",
      dueMonthOffset: 1,
      dueDay: 25,
    },
    { code: "DCTFWEB", name: "DCTFWeb", dueMonthOffset: 1, dueDay: 15 },
    { code: "ESOCIAL", name: "Folha e eSocial", dueMonthOffset: 1, dueDay: 15 },
    { code: "EFD-REINF", name: "EFD-Reinf", dueMonthOffset: 1, dueDay: 15 },
    { code: "FGTS", name: "FGTS Digital", dueMonthOffset: 1, dueDay: 20 },
    {
      code: "EFD-CONTRIB",
      name: "EFD Contribuições",
      dueMonthOffset: 2,
      dueDay: 10,
    },
    {
      code: "EFD-ICMS-IPI",
      name: "EFD ICMS/IPI",
      dueMonthOffset: 1,
      dueDay: 20,
    },
    {
      code: "IRPJ-CSLL",
      name: "IRPJ/CSLL estimativa mensal",
      dueMonthOffset: 1,
      dueDay: 30,
    },
    {
      code: "ECD",
      name: "SPED ECD (anual)",
      dueMonthOffset: 0,
      dueDay: 31,
      onlyMonths: [12],
      annualDue: { month: 5, day: 31 },
    },
    {
      code: "ECF",
      name: "SPED ECF (anual)",
      dueMonthOffset: 0,
      dueDay: 31,
      onlyMonths: [12],
      annualDue: { month: 7, day: 31 },
    },
  ],
};

export function parseCompetence(competence: string): {
  year: number;
  month: number;
} {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(competence);
  if (!match)
    throw new HttpError(400, "Minha competência é no formato AAAA-MM.");
  return { year: Number(match[1]), month: Number(match[2]) };
}

function isoDate(year: number, month: number, day: number): string {
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const d = Math.min(day, last);
  return `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export function dueDateFor(
  template: ObligationTemplate,
  competence: string,
): string {
  const { year, month } = parseCompetence(competence);
  if (template.annualDue)
    return isoDate(year + 1, template.annualDue.month, template.annualDue.day);
  const total = year * 12 + (month - 1) + template.dueMonthOffset;
  return isoDate(Math.floor(total / 12), (total % 12) + 1, template.dueDay);
}

export function templatesFor(
  regime: string,
  competence: string,
): ObligationTemplate[] {
  const { month } = parseCompetence(competence);
  const list =
    OBLIGATIONS_BY_REGIME[
      (regime as Regime) in OBLIGATIONS_BY_REGIME
        ? (regime as Regime)
        : "simples"
    ];
  return list.filter((t) => !t.onlyMonths || t.onlyMonths.includes(month));
}

export function obligationState(
  status: string,
  dueDate: string,
  deliveredAt: string,
  today: string,
): string {
  if (status === "entregue")
    return deliveredAt && deliveredAt > dueDate
      ? "entregue_atrasada"
      : "entregue";
  if (status === "dispensada") return "dispensada";
  if (dueDate < today) return "atrasada";
  return status;
}

export function feeStatus(
  amountCents: number,
  paidCents: number,
  dueDate: string,
  today: string,
): string {
  if (paidCents >= amountCents) return "recebido";
  if (paidCents > 0) return dueDate < today ? "parcial_vencido" : "parcial";
  return dueDate < today ? "vencido" : "aberto";
}

/** dias até vencer; negativo = já venceu */
export function daysUntil(date: string, today: string): number {
  const ms = Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`);
  return Math.round(ms / 86400000);
}

export function validityState(expiresAt: string, today: string): string {
  const days = daysUntil(expiresAt, today);
  if (days < 0) return "vencida";
  if (days <= 30) return "vencendo";
  return "valida";
}

export function readjustedCents(monthlyCents: number, percent: number): number {
  return Math.round(monthlyCents * (1 + percent / 100));
}
