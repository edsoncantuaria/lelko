import type { Lang } from "./i18n";

const LOCALES: Record<Lang, string> = { pt: "pt-BR", en: "en-US", es: "es-ES" };
export const locale = (lang: Lang) => LOCALES[lang];

export const todayIso = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export function money(lang: Lang, cents: unknown): string {
  return (Number(cents ?? 0) / 100).toLocaleString(locale(lang), {
    style: "currency",
    currency: "BRL",
  });
}
export function dateText(lang: Lang, value: unknown): string {
  const s = String(value ?? "");
  if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
  const [y, m, d] = s.slice(0, 10).split("-");
  return lang === "en" ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
}
export function competenceLabel(lang: Lang, comp: string): string {
  const [y, m] = comp.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(locale(lang), {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function monthName(lang: Lang, month: number, style: "long" | "short") {
  return new Date(Date.UTC(2026, month - 1, 1)).toLocaleDateString(
    locale(lang),
    {
      month: style,
      timeZone: "UTC",
    },
  );
}
export function shiftMonth(comp: string, delta: number): string {
  const [y, m] = comp.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
}
export function initials(name: unknown): string {
  return String(name ?? "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}
export function onlyDigits(value: unknown): string {
  return String(value ?? "").replace(/\D/g, "");
}

export function parseMoney(value: string): number {
  const raw = String(value ?? "").replace(/[^\d,.-]/g, "");
  if (!raw) return 0;
  let normalized = raw;
  if (raw.includes(",") && raw.includes("."))
    normalized = raw.replace(/\./g, "").replace(",", ".");
  else if (raw.includes(",")) normalized = raw.replace(",", ".");
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(raw))
    normalized = raw.replace(/\./g, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) : 0;
}
export function parseDecimal(value: string): number {
  const raw = String(value ?? "")
    .replace(/[^\d,.-]/g, "")
    .trim();
  if (!raw) return Number.NaN;
  const normalized =
    raw.includes(",") && !raw.includes(".")
      ? raw.replace(",", ".")
      : raw.includes(",") && raw.includes(".")
        ? raw.replace(/\./g, "").replace(",", ".")
        : raw;
  return Number(normalized);
}
export function percentInput(value: unknown): string {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? String(n).replace(".", ",") : "";
}
export function moneyInput(cents: unknown): string {
  return (Number(cents ?? 0) / 100).toLocaleString("pt-BR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
export function maskDocument(value: string): string {
  const d = onlyDigits(value).slice(0, 14);
  if (d.length <= 11)
    return d
      .replace(/^(\d{3})(\d)/, "$1.$2")
      .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
      .replace(/\.(\d{3})(\d)/, ".$1-$2");
  return d
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2");
}

/** Telefone brasileiro: fixo (10 dígitos) ou celular (11), aceita +55/55 na colagem. */
export function phoneDigits(value: unknown): string {
  let d = onlyDigits(value);
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d.slice(0, 11);
}
export function maskPhone(value: unknown): string {
  const d = phoneDigits(value);
  if (!d) return "";
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}
export function isValidPhone(value: unknown): boolean {
  const d = phoneDigits(value);
  return !d || d.length === 10 || d.length === 11;
}
export const telHref = (value: unknown) => {
  const d = phoneDigits(value);
  return d ? `tel:+55${d}` : "";
};
export const whatsappHref = (value: unknown) => {
  const d = phoneDigits(value);
  return d ? `https://wa.me/55${d}` : "";
};

export function isValidCpf(value: unknown): boolean {
  const d = onlyDigits(value);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}
export function isValidCnpj(value: unknown): boolean {
  const d = onlyDigits(value);
  if (d.length !== 14 || /^(\d)\1{13}$/.test(d)) return false;
  const calc = (len: number) => {
    let weight = len - 7;
    let sum = 0;
    for (let i = 0; i < len; i++) {
      sum += Number(d[i]) * weight--;
      if (weight < 2) weight = 9;
    }
    const rest = sum % 11;
    return rest < 2 ? 0 : 11 - rest;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}
/** Chave de erro para CPF/CNPJ (vazio é aceito). */
export function documentErrorKey(value: unknown): string {
  const d = onlyDigits(value);
  if (!d) return "";
  if (d.length === 11) return isValidCpf(d) ? "" : "form.cpf";
  if (d.length === 14) return isValidCnpj(d) ? "" : "form.cnpj";
  return "form.document";
}

export function isValidIsoDate(value: unknown): boolean {
  const s = String(value ?? "");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}
export function isValidMonth(value: unknown): boolean {
  const s = String(value ?? "");
  if (!/^\d{4}-\d{2}$/.test(s)) return false;
  const m = Number(s.slice(5, 7));
  return m >= 1 && m <= 12;
}
