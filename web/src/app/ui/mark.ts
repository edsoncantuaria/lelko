import { Component, Input } from "@angular/core";

/** Selo da marca: check sobre a base de um carimbo, em quadrado esmeralda. */
@Component({
  selector: "app-mark",
  standalone: true,
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="6" fill="#0E7A5F" />
      <path
        d="M9 13.8l4.8 4.8L23 9.4"
        fill="none"
        stroke="#FFFFFF"
        stroke-width="3"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <rect x="8" y="22.5" width="16" height="2.6" rx="1.3" fill="#A9E4CF" />
    </svg>
  `,
  styles: [
    `
      :host {
        display: inline-block;
        flex: none;
        line-height: 0;
      }
      svg {
        width: 100%;
        height: 100%;
        display: block;
      }
    `,
  ],
  host: { "[style.width.px]": "size", "[style.height.px]": "size" },
})
export class Mark {
  @Input() size = 32;
}
