import type { Store } from "../core/store";
import type { Option } from "../core/types";
import { parseMoney } from "../core/format";

export { parseMoney };
export const str = (v: unknown) => String(v ?? "");

/** Salva, recarrega os dados e avisa; erros sobem para o diálogo mostrar sem perder o digitado. */
export async function commit(
  s: Store,
  doIt: () => Promise<unknown>,
  okKey: string,
  params?: Record<string, string | number>,
) {
  await doIt();
  await s.reload();
  s.notify(s.t(okKey, params));
}

export const opts = (s: Store, prefix: string, keys: string[]): Option[] =>
  keys.map((k) => ({ value: k, label: s.t(`${prefix}.${k}`) }));

export const regimeOptions = (s: Store) =>
  opts(s, "regime", ["mei", "simples", "presumido", "real"]);
export const roleOptions = (s: Store) =>
  opts(s, "role", ["socio", "contador", "assistente", "fiscal", "folha"]);
