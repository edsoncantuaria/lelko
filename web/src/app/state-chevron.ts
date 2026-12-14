import {
  AfterViewInit,
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  ViewChild,
} from "@angular/core";
import { createMorph, type Morph } from "morphicons/dom";

/** Chevron de estado (fechado/aberto) com morph de mola; respeita o reduced-motion do sistema. */
@Component({
  selector: "app-state-chevron",
  standalone: true,
  template: `
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <path #path d="M6 9l6 6 6-6" />
    </svg>
  `,
  styles: [
    ":host { display: inline-flex; flex: none; } svg { display: block; }",
  ],
})
export class StateChevron implements AfterViewInit, OnChanges, OnDestroy {
  @Input() open = false;
  @ViewChild("path") pathRef?: ElementRef<SVGPathElement>;
  private morph?: Morph;

  ngAfterViewInit(): void {
    if (this.pathRef) {
      this.morph = createMorph(
        this.pathRef.nativeElement,
        this.open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6",
        { reducedMotion: "user", strokeWidth: 2 },
      );
    }
  }

  ngOnChanges(): void {
    this.morph?.morphTo(this.open ? "M6 15l6-6 6 6" : "M6 9l6 6 6-6");
  }

  ngOnDestroy(): void {
    this.morph?.destroy();
  }
}
