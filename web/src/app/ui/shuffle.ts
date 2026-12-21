import {
  Component,
  ElementRef,
  Input,
  OnChanges,
  OnDestroy,
  inject,
} from "@angular/core";

const GLYPHS = "0123456789";
const reduced = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Embaralha os dígitos e assenta no valor final; estático com reduced-motion. */
@Component({
  selector: "app-shuffle",
  standalone: true,
  template: `{{ shown }}`,
  styles: [":host{font-variant-numeric:tabular-nums;display:inline-block}"],
  host: { "[attr.aria-label]": "text" },
})
export class Shuffle implements OnChanges, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  @Input() text = "";
  @Input() duration = 520;
  shown = "";
  private frame = 0;

  ngOnChanges() {
    cancelAnimationFrame(this.frame);
    if (reduced() || !this.shown) {
      this.shown = this.text;
      return;
    }
    const start = performance.now();
    const target = this.text;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / this.duration);
      this.shown = [...target]
        .map((ch, i) =>
          /\d/.test(ch) && p < (i + 1) / (target.length + 1) + 0.3 && p < 1
            ? GLYPHS[Math.floor(Math.random() * 10)]
            : ch,
        )
        .join("");
      if (p < 1) this.frame = requestAnimationFrame(tick);
      else this.shown = target;
    };
    this.frame = requestAnimationFrame(tick);
  }
  ngOnDestroy() {
    cancelAnimationFrame(this.frame);
  }
}
