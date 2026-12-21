import { inject } from "@angular/core";
import { dateText, money } from "../core/format";
import { Store } from "../core/store";
import type { Row } from "../core/types";

/** Utilidades comuns às telas: dinheiro, data e filtro por texto no idioma ativo. */
export abstract class ViewBase {
  s = inject(Store);
  money = (cents: unknown) => money(this.s.lang, cents);
  date = (value: unknown) => dateText(this.s.lang, value);
  str = (value: unknown) => String(value ?? "");
  text = (key: string, params?: Record<string, string | number>) =>
    this.s.t(key, params);
  clientOf(row: Row) {
    return this.s.clients.find((c) => c["id"] === row["clientId"]);
  }
  openClient(row: Row) {
    const client = this.clientOf(row);
    if (client) this.s.clientDrawer = client;
  }
}
