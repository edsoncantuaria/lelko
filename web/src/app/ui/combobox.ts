import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewChild,
  inject,
} from "@angular/core";
import { Icon } from "./icon";
import { placePopover } from "./popover";
import { TPipe } from "../core/t.pipe";
import type { Option } from "../core/types";

/** Seleção própria (substitui o select nativo): teclado, busca e rótulo acessível. */
@Component({
  selector: "app-combobox",
  standalone: true,
  imports: [Icon, TPipe],
  template: `
    <button
      #btn
      type="button"
      class="combo-btn"
      role="combobox"
      aria-haspopup="listbox"
      [attr.aria-expanded]="open"
      [attr.aria-label]="label || null"
      [attr.id]="inputId || null"
      [attr.aria-invalid]="invalid ? true : null"
      [disabled]="disabled"
      (click)="toggle()"
      (keydown)="onKey($event)"
    >
      <span class="combo-text" [class.placeholder]="!selected">{{
        selected?.label ?? placeholder
      }}</span>
      <app-icon name="down" [size]="14" />
    </button>
    @if (open) {
      <div #pop class="popover" role="listbox" (keydown)="onKey($event)">
        @if (options.length > 7) {
          <input
            #q
            class="combo-search"
            type="search"
            [attr.aria-label]="'common.search' | t"
            [placeholder]="'common.search' | t"
            [value]="query"
            (input)="query = q.value; active = 0"
            (keydown)="onKey($event)"
          />
        }
        @for (o of visible; track o.value; let i = $index) {
          <button
            type="button"
            role="option"
            class="opt"
            [class.active]="i === active"
            [attr.aria-selected]="o.value === value"
            (mousemove)="active = i"
            (click)="pick(o)"
          >
            <span>{{ o.label }}</span>
            @if (o.value === value) {
              <app-icon name="check" [size]="14" />
            }
          </button>
        } @empty {
          <p class="none">{{ "common.noResults" | t }}</p>
        }
      </div>
    }
  `,
  styleUrl: "./combobox.css",
})
export class Combobox {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  @Input() options: Option[] = [];
  @Input() value = "";
  @Input() placeholder = "—";
  @Input() label = "";
  @Input() inputId = "";
  @Input() disabled = false;
  @Input() invalid = false;
  @Output() valueChange = new EventEmitter<string>();
  @ViewChild("btn") btn?: ElementRef<HTMLButtonElement>;
  @ViewChild("pop") set pop(el: ElementRef<HTMLElement> | undefined) {
    if (el && this.btn)
      placePopover(this.btn.nativeElement, el.nativeElement, 200);
    const input = el?.nativeElement.querySelector("input");
    if (input && !this.focused) {
      input.focus();
      this.focused = true;
    }
  }
  open = false;
  query = "";
  active = 0;
  private focused = false;

  get selected() {
    return this.options.find((o) => o.value === this.value);
  }
  get visible() {
    const q = this.query.toLowerCase();
    return q
      ? this.options.filter((o) => o.label.toLowerCase().includes(q))
      : this.options;
  }
  toggle() {
    if (this.open) return this.close();
    this.open = true;
    this.query = "";
    this.focused = false;
    this.active = Math.max(
      0,
      this.options.findIndex((o) => o.value === this.value),
    );
  }
  close() {
    this.open = false;
    this.btn?.nativeElement.focus();
  }
  pick(o: Option) {
    this.value = o.value;
    this.valueChange.emit(o.value);
    this.close();
  }
  onKey(e: KeyboardEvent) {
    if (!this.open) {
      if (["ArrowDown", "ArrowUp"].includes(e.key)) {
        e.preventDefault();
        this.toggle();
      }
      return;
    }
    const n = this.visible.length;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      this.active = Math.min(n - 1, this.active + 1);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      this.active = Math.max(0, this.active - 1);
    } else if (e.key === "Enter" && this.visible[this.active]) {
      e.preventDefault();
      this.pick(this.visible[this.active]);
    } else if (e.key === "Tab") this.open = false;
  }
  @HostListener("document:click", ["$event"])
  outside(e: MouseEvent) {
    if (this.open && !this.host.nativeElement.contains(e.target as Node))
      this.open = false;
  }
  @HostListener("window:scroll")
  @HostListener("window:resize")
  reflow() {
    this.open = false;
  }
}
