import { splitCompetence } from "./catalog.js";
import { HttpError } from "./util.js";

export * from "./catalog.js";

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
    throw new HttpError(400, "Parcelamento de 1 a 12 vezes.");
  if (!Number.isInteger(amountCents) || amountCents < 100)
    throw new HttpError(400, "Cobrança a partir de R$ 1,00.");
  const base = Math.floor(amountCents / installments);
  const rest = amountCents - base * installments;
  return Array.from(
    { length: installments },
    (_, i) => base + (i < rest ? 1 : 0),
  );
}

export const OBLIGATION_STATUSES = [
  "pendente",
  "em_andamento",
  "entregue",
  "dispensada",
  "cancelada",
] as const;
export const TASK_STATUSES = [
  "aberta",
  "em_andamento",
  "concluida",
  "cancelada",
] as const;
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

export function parseCompetence(competence: string): {
  year: number;
  month: number;
} {
  try {
    return splitCompetence(competence);
  } catch {
    throw new HttpError(400, "A competência é no formato AAAA-MM.");
  }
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
  if (status === "dispensada" || status === "cancelada") return status;
  if (dueDate < today) return "atrasada";
  return status;
}

export function feeStatus(
  amountCents: number,
  paidCents: number,
  dueDate: string,
  today: string,
  canceled = false,
): string {
  if (paidCents >= amountCents) return "recebido";
  if (canceled) return "cancelada";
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

/** Só dígitos de um CPF/CNPJ; vazio é aceito (cadastro sem documento). */
export function documentDigits(value: string): string {
  const digits = value.replace(/\D/g, "");
  if (digits && digits.length !== 11 && digits.length !== 14)
    throw new HttpError(
      400,
      "Informe um CNPJ (14 dígitos) ou CPF (11 dígitos).",
    );
  return digits;
}

/** Valor que ainda conta como a receber: cobrança cancelada só mantém o já pago. */
export function effectiveCents(
  amountCents: number,
  paidCents: number,
  canceled: boolean,
): number {
  return canceled ? paidCents : amountCents;
}
