import { Component, Input } from "@angular/core";
import { LucideAngularModule, Stamp } from "lucide-angular";

/** Selo da marca: Stamp (Lucide) branco em selo vinho de canto dobrado. */
@Component({
  selector: "app-mark",
  standalone: true,
  imports: [LucideAngularModule],
  template: `
    <svg viewBox="0 0 32 32" aria-hidden="true" class="seal">
      <path
        d="M0 6a6 6 0 0 1 6-6h15l11 11v15a6 6 0 0 1-6 6H6a6 6 0 0 1-6-6z"
        fill="#3D1220"
      />
      <path d="M21 0l11 11h-7a4 4 0 0 1-4-4z" fill="#B87333" />
    </svg>
    <lucide-icon
      class="glyph"
      [img]="stamp"
      [size]="size * 0.56"
      [strokeWidth]="1.9"
      color="#FAF7F2"
    />
  `,
  styles: [
    `
      :host {
        position: relative;
        display: inline-block;
        flex: none;
        line-height: 0;
      }
      .seal {
        width: 100%;
        height: 100%;
        display: block;
      }
      .glyph {
        position: absolute;
        left: 50%;
        top: 54%;
        transform: translate(-50%, -50%);
      }
    `,
  ],
  host: { "[style.width.px]": "size", "[style.height.px]": "size" },
})
export class Mark {
  @Input() size = 32;
  readonly stamp = Stamp;
}
