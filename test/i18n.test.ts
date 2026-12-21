import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { STRINGS } from "../web/src/app/core/i18n/index.js";
import { VIEWS } from "../web/src/app/core/types.js";

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.(ts|html)$/.test(name) && !path.includes("/i18n/") ? [path] : [];
  });
}

/** Chaves escritas literalmente: t("x.y"), text("x.y"), s.t("x.y") e "x.y" | t. */
function literalKeys(): Map<string, string> {
  const found = new Map<string, string>();
  const patterns = [
    /\b(?:t|text)\(\s*["']([\w.-]+\.[\w.-]+)["']/g,
    /["']([\w.-]+\.[\w.-]+)["']\s*\|\s*t\b/g,
  ];
  for (const file of sources("web/src/app")) {
    const body = readFileSync(file, "utf8");
    for (const re of patterns)
      for (const m of body.matchAll(re)) found.set(m[1], file);
  }
  return found;
}

const FAMILIES: Record<string, string[]> = {
  nav: [...VIEWS],
  regime: ["mei", "simples", "presumido", "real"],
  role: ["socio", "contador", "assistente", "fiscal", "folha"],
  certKind: ["A1", "A3", "e-CNPJ", "e-CPF", "outro"],
  ctdKind: [
    "federal",
    "estadual",
    "municipal",
    "fgts",
    "trabalhista",
    "falencia",
  ],
  docCat: ["fiscal", "contabil", "folha", "societario", "certidao", "outros"],
  obStatus: ["pendente", "em_andamento", "entregue", "dispensada", "cancelada"],
  tkStatus: ["aberta", "em_andamento", "concluida", "cancelada"],
  "mesa.f": ["all", "open", "late", "done"],
  "tk.f": ["open", "done", "canceled", "all"],
  "export.k": [
    "clientes",
    "obrigacoes",
    "tarefas",
    "honorarios",
    "recibos",
    "certidoes",
    "certificados",
  ],
};
for (const mode of ["login", "register", "forgot", "reset"])
  for (const part of ["title", "lead", "submit"])
    (FAMILIES[`auth.${part}`] ??= []).push(mode);
for (const area of [
  "obligations",
  "documents",
  "tasks",
  "fees",
  "certs",
  "report",
])
  for (const part of ["t", "b"])
    (FAMILIES[`land.cover.${area}`] ??= []).push(part);
for (const step of ["client", "generate", "deliver", "bill"])
  for (const part of ["t", "b"])
    (FAMILIES[`land.step.${step}`] ??= []).push(part);

describe("idiomas internos", () => {
  const pt = Object.keys(STRINGS.pt);
  it("pt, en e es têm exatamente as mesmas chaves", () => {
    expect(Object.keys(STRINGS.en).sort()).toEqual([...pt].sort());
    expect(Object.keys(STRINGS.es).sort()).toEqual([...pt].sort());
  });
  it("toda chave usada no código existe nos três idiomas", () => {
    const missing = [...literalKeys()].filter(([key]) => !(key in STRINGS.pt));
    expect(missing).toEqual([]);
  });
  it("famílias de chaves dinâmicas estão completas", () => {
    const missing = Object.entries(FAMILIES).flatMap(([prefix, items]) =>
      items.map((i) => `${prefix}.${i}`).filter((k) => !(k in STRINGS.pt)),
    );
    expect(missing).toEqual([]);
  });
  it("nenhum texto está vazio e os parâmetros batem entre idiomas", () => {
    const params = (s: string) =>
      [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
    for (const key of pt) {
      const base = (STRINGS.pt as Record<string, string>)[key];
      expect(base.trim(), key).not.toBe("");
      for (const lang of ["en", "es"] as const)
        expect(
          params(STRINGS[lang][key as keyof typeof STRINGS.pt]),
          `${lang}:${key}`,
        ).toEqual(params(base));
    }
  });
  it("copy sem primeira pessoa", () => {
    const rules = {
      pt: /\b(eu|meu|minha|meus|minhas|nosso|nossa|nossos|nossas|nós)\b/i,
      en: /\b(I|my|mine|we|our|ours|us)\b/,
      es: /\b(yo|mi|mis|nuestro|nuestra|nuestros|nuestras|nosotros)\b/i,
    };
    for (const lang of ["pt", "en", "es"] as const)
      for (const [key, text] of Object.entries(STRINGS[lang]))
        expect(text, `${lang}:${key}`).not.toMatch(rules[lang]);
  });
});
