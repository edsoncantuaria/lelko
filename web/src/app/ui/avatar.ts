import { Component, Input } from "@angular/core";
import { initials } from "../core/format";

/** Logo/foto do cliente ou pessoa; sem imagem, iniciais. */
@Component({
  selector: "app-avatar",
  standalone: true,
  template: `@if (src) {
      <img [src]="src" alt="" />
    } @else {
      <span>{{ ini }}</span>
    }`,
  styles: [
    `
      :host {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        border-radius: var(--radius);
        background: var(--accent-soft);
        border: 1px solid var(--hair);
        color: var(--accent-press);
        font: 700 10.5px/1 var(--font-ui);
        overflow: hidden;
      }
      :host(.round) {
        border-radius: 50%;
      }
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
    `,
  ],
  host: {
    "[style.width.px]": "size",
    "[style.height.px]": "size",
    "[class.round]": "round",
  },
})
export class Avatar {
  @Input() src: unknown = "";
  @Input() name: unknown = "";
  @Input() size = 28;
  @Input() round = false;
  get ini() {
    return initials(this.name);
  }
}
