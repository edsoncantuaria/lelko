/** Catálogo puro (sem Node): usado pelo servidor e pela demonstração da landing. */
export const REGIMES = ["mei", "simples", "presumido", "real"] as const;
export type Regime = (typeof REGIMES)[number];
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
 *  aqui fica a data-base do calendário federal mais comum. */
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

/** Divide AAAA-MM; competência inválida é erro de programação aqui. */
export function splitCompetence(competence: string): {
  year: number;
  month: number;
} {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(competence);
  if (!match) throw new Error("A competência é no formato AAAA-MM.");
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
  const { year, month } = splitCompetence(competence);
  if (template.annualDue)
    return isoDate(year + 1, template.annualDue.month, template.annualDue.day);
  const total = year * 12 + (month - 1) + template.dueMonthOffset;
  return isoDate(Math.floor(total / 12), (total % 12) + 1, template.dueDay);
}

export function templatesFor(
  regime: string,
  competence: string,
): ObligationTemplate[] {
  const { month } = splitCompetence(competence);
  const list =
    OBLIGATIONS_BY_REGIME[
      (regime as Regime) in OBLIGATIONS_BY_REGIME
        ? (regime as Regime)
        : "simples"
    ];
  return list.filter((t) => !t.onlyMonths || t.onlyMonths.includes(month));
}
