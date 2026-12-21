import {
  Directive,
  ElementRef,
  EventEmitter,
  OnDestroy,
  OnInit,
  Output,
  inject,
} from "@angular/core";

/** ScrollReveal próprio: a seção entra (opacity/translate) ao aparecer na rolagem. */
@Directive({ selector: "[appReveal]", standalone: true })
export class Reveal implements OnInit, OnDestroy {
  private el = inject<ElementRef<HTMLElement>>(ElementRef);
  private io?: IntersectionObserver;
  /** Dispara uma vez quando a seção entra na tela (ou de imediato com reduced-motion). */
  @Output() seen = new EventEmitter<void>();

  ngOnInit() {
    const node = this.el.nativeElement;
    if (
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
      !("IntersectionObserver" in window)
    ) {
      node.classList.add("reveal", "in");
      this.seen.emit();
      return;
    }
    node.classList.add("reveal");
    this.io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          node.classList.add("in");
          this.seen.emit();
          this.io?.disconnect();
        }
      },
      { threshold: 0.15 },
    );
    this.io.observe(node);
  }
  ngOnDestroy() {
    this.io?.disconnect();
  }
}
