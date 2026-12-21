import { Pipe, PipeTransform, inject } from "@angular/core";
import { Store } from "./store";
import { translate } from "./i18n";

/** {{ 'chave' | t }} ou {{ 'chave' | t: { n: 3 } }} no idioma ativo. */
@Pipe({ name: "t", standalone: true, pure: false })
export class TPipe implements PipeTransform {
  private store = inject(Store);
  transform(key: string, params?: Record<string, string | number>): string {
    return translate(this.store.lang, key, params);
  }
}
