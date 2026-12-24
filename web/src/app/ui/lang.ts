import { Component, inject } from "@angular/core";
import { LANGS } from "../core/i18n";
import { Store } from "../core/store";

/** Seletor de idioma só com bandeiras (SVG embutido, sem emoji nem CDN). */
@Component({
  selector: "app-lang",
  standalone: true,
  template: `
    <div class="flags" role="group" [attr.aria-label]="s.t('common.language')">
      @for (l of langs; track l.value) {
        <button
          type="button"
          [attr.aria-label]="l.name"
          [attr.aria-pressed]="s.lang === l.value"
          (click)="s.setLang(l.value)"
        >
          <img [src]="l.flag" alt="" width="20" height="14" />
        </button>
      }
    </div>
  `,
  styles: [
    `
      .flags {
        display: inline-flex;
        gap: 4px;
      }
      button {
        display: grid;
        place-items: center;
        width: 30px;
        height: 26px;
        padding: 0;
        border: 1px solid transparent;
        border-radius: var(--radius);
        background: transparent;
        opacity: 0.6;
        transition:
          opacity 140ms var(--ease-natural),
          border-color 140ms var(--ease-natural);
      }
      button:hover {
        opacity: 1;
      }
      button[aria-pressed="true"] {
        opacity: 1;
        border-color: var(--accent);
      }
      img {
        width: 20px;
        height: 14px;
        object-fit: cover;
        border-radius: 2px;
        display: block;
      }
    `,
  ],
})
export class Lang {
  s = inject(Store);
  langs = LANGS;
}
