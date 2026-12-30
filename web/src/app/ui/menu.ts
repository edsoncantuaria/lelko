import {
  Component,
  ElementRef,
  HostListener,
  Input,
  ViewChild,
  inject,
} from "@angular/core";
import { Icon } from "./icon";
import { placePopover } from "./popover";

export interface MenuItem {
  label: string;
  icon?: string;
  danger?: boolean;
  hidden?: boolean;
  run: () => void;
}

export const MENU_STYLES = `
      .popover {
        position: fixed;
        z-index: 95;
        max-height: calc(100dvh - 16px);
        max-width: calc(100vw - 16px);
        overflow-y: auto;
        animation: menuIn 180ms var(--ease-out);
        transform-origin: top;
        padding: 4px;
        background: var(--card);
        border: 1px solid var(--hair-strong);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-pop);
      }
      .popover button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 36px;
        padding: 0 12px;
        border: 0;
        border-radius: var(--radius);
        background: transparent;
        color: var(--ink);
        font: inherit;
        white-space: nowrap;
        text-align: left;
        transition: background 120ms var(--ease-natural);
      }
      .popover button:hover,
      .popover button:focus-visible {
        background: var(--subtle);
      }
      .popover .danger {
        color: var(--late);
      }
      @keyframes menuIn {
        from {
          opacity: 0;
          transform: translateY(-4px) scale(0.97);
        }
      }
`;

/** Menu "…" de ações secundárias (role=menu, teclado e foco devolvido ao gatilho). */
@Component({
  selector: "app-menu",
  standalone: true,
  imports: [Icon],
  template: `
    <button
      #btn
      type="button"
      class="more"
      aria-haspopup="menu"
      [attr.aria-expanded]="open"
      [attr.aria-label]="label"
      (click)="toggle($event)"
    >
      <app-icon name="more" [size]="18" />
    </button>
    @if (open) {
      <div #pop class="popover" role="menu" (keydown)="onKey($event)">
        @for (item of shown; track item.label) {
          <button
            type="button"
            role="menuitem"
            [class.danger]="item.danger"
            (click)="choose(item, $event)"
          >
            @if (item.icon) {
              <app-icon [name]="item.icon" [size]="15" />
            }
            {{ item.label }}
          </button>
        }
      </div>
    }
  `,
  styles: [
    MENU_STYLES,
    `
      :host {
        display: inline-block;
      }
      .more {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: var(--radius);
        background: transparent;
        color: var(--muted);
        transition:
          background 140ms var(--ease-natural),
          color 140ms var(--ease-natural);
      }
      .more:hover,
      .more[aria-expanded="true"] {
        background: var(--subtle);
        color: var(--ink);
      }
    `,
  ],
})
export class Menu {
  protected host = inject<ElementRef<HTMLElement>>(ElementRef);
  @Input() items: MenuItem[] = [];
  @Input() label = "…";
  @ViewChild("btn") btn?: ElementRef<HTMLButtonElement>;
  @ViewChild("pop") set pop(el: ElementRef<HTMLElement> | undefined) {
    if (!el || !this.btn) return;
    const pop = el.nativeElement;
    placePopover(this.btn.nativeElement, pop, 180);
    const rect = this.btn.nativeElement.getBoundingClientRect();
    pop.style.left = `${Math.max(8, rect.right - pop.offsetWidth)}px`;
    pop.querySelector<HTMLElement>("button")?.focus();
  }
  open = false;
  get shown() {
    return this.items.filter((i) => !i.hidden);
  }
  toggle(e: Event) {
    e.stopPropagation();
    this.open = !this.open;
  }
  choose(item: MenuItem, e: Event) {
    e.stopPropagation();
    this.close();
    item.run();
  }
  close() {
    this.open = false;
    this.btn?.nativeElement.focus();
  }
  onKey(e: KeyboardEvent) {
    const buttons = [
      ...this.host.nativeElement.querySelectorAll<HTMLElement>(
        "[role=menuitem]",
      ),
    ];
    const i = buttons.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") {
      e.stopPropagation();
      this.close();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      buttons[(i + 1) % buttons.length]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      buttons[(i - 1 + buttons.length) % buttons.length]?.focus();
    } else if (e.key === "Tab") this.close();
  }
  @HostListener("document:click", ["$event"])
  outside(e: MouseEvent) {
    if (this.open && !this.host.nativeElement.contains(e.target as Node))
      this.open = false;
  }
  @HostListener("window:resize")
  @HostListener("window:scroll")
  reflow() {
    this.open = false;
  }
}
