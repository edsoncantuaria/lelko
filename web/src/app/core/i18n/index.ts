import { en } from "./en";
import { es } from "./es";
import { pt, type Key } from "./pt";

export type Lang = "pt" | "en" | "es";
export type { Key };
export const STRINGS: Record<Lang, Record<Key, string>> = { pt, en, es };
export const LANGS: {
  value: Lang;
  code: string;
  name: string;
  flag: string;
}[] = [
  {
    value: "pt",
    code: "pt-BR",
    name: "Português (Brasil)",
    flag: "assets/flags/br.svg",
  },
  {
    value: "en",
    code: "en-US",
    name: "English (United States)",
    flag: "assets/flags/us.svg",
  },
  {
    value: "es",
    code: "es-ES",
    name: "Español (España)",
    flag: "assets/flags/es.svg",
  },
];

export function translate(
  lang: Lang,
  key: string,
  params?: Record<string, string | number>,
): string {
  const text = (STRINGS[lang] as Record<string, string>)[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (_, name: string) =>
    String(params[name] ?? ""),
  );
}
