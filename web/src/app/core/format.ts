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
export function parseMoney(value: string): number {
  const normalized = value.replace(/\./g, "").replace(",", ".");
  return Math.round(Number(normalized || 0) * 100);
}
export function moneyInput(cents: unknown): string {
  return (Number(cents ?? 0) / 100).toFixed(2).replace(".", ",");
}
export function maskDocument(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 14);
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
