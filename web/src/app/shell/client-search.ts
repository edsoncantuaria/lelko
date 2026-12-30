import {
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  inject,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { openClient } from "../actions/clients";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { placePopover } from "../ui/popover";
import { maskDocument, onlyDigits } from "../core/format";
import { matches } from "../core/selectors";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";

/** Busca por cliente ou CNPJ: abre a ficha do cliente em gaveta. */
@Component({
  selector: "app-client-search",
  standalone: true,
  imports: [FormsModule, Avatar, Icon, TPipe],
  template: `
    <label #box class="box">
      <app-icon name="search" [size]="15" />
      <input
        type="search"
        autocomplete="off"
        [attr.aria-label]="'search.label' | t"
        [placeholder]="'search.placeholder' | t"
        [(ngModel)]="q"
        (focus)="open = true"
        (input)="open = true"
        (keydown.escape)="onEscape($event)"
        (keydown.enter)="first()"
      />
    </label>
    @if (open && (q.trim() || !s.clients.length)) {
      <ul #pop class="results" role="listbox">
        @for (c of results; track c["id"]) {
          <li>
            <button type="button" role="option" (click)="pick(c)">
              <app-avatar [src]="c['logo']" [name]="c['name']" [size]="26" />
              <span>
                <strong>{{ c["name"] }}</strong>
                <small class="mono">{{ doc(c) }}</small>
              </span>
            </button>
          </li>
        } @empty {
          <li class="none">{{ "search.none" | t }}</li>
          @if (!s.clients.length) {
            <li>
              <button type="button" class="create" (click)="create()">
                <app-icon name="plus" [size]="15" />{{ "cl.new" | t }}
              </button>
            </li>
          }
        }
      </ul>
    }
  `,
  styles: [
    `
      :host {
        position: relative;
        display: block;
      }
      .box {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: var(--control);
        padding: 0 10px;
        background: var(--card);
        border: 1px solid var(--line);
        border-radius: var(--radius);
        color: var(--muted);
        transition: border-color 140ms var(--ease-natural);
      }
      .box:focus-within {
        border-color: var(--accent);
        box-shadow: 0 0 0 1px var(--accent);
      }
      input {
        flex: 1;
        min-width: 0;
        border: 0;
        outline: 0;
        background: transparent;
        padding: 0;
        min-height: 34px;
        color: var(--ink);
      }
      input::-webkit-search-cancel-button {
        display: none;
      }
      .results {
        position: fixed;
        z-index: 70;
        margin: 0;
        padding: 4px;
        list-style: none;
        background: var(--card);
        border: 1px solid var(--hair-strong);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-pop);
        max-height: 320px;
        overflow-y: auto;
        animation: searchIn 180ms var(--ease-out);
        transform-origin: top;
      }
      .results button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 6px 8px;
        border: 0;
        border-radius: var(--radius);
        background: transparent;
        text-align: left;
        transition: background 120ms var(--ease-natural);
      }
      .results button:hover,
      .results button:focus-visible {
        background: var(--subtle);
      }
      .results .create {
        color: var(--accent-hover);
        font-weight: 600;
        border: 1px dashed var(--accent);
        margin-top: 4px;
      }
      strong {
        display: block;
        font-size: 13px;
        font-weight: 600;
      }
      small {
        color: var(--muted);
        font-size: 12px;
      }
      .none {
        padding: 10px;
        color: var(--muted);
        font-size: 13px;
      }
      @keyframes searchIn {
        from {
          opacity: 0;
          transform: translateY(-4px) scale(0.97);
        }
      }
    `,
  ],
})
export class ClientSearch {
  s = inject(Store);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  @ViewChild("box") box?: ElementRef<HTMLElement>;
  @ViewChild("pop") set pop(el: ElementRef<HTMLElement> | undefined) {
    if (el && this.box)
      placePopover(this.box.nativeElement, el.nativeElement, 220);
  }
  q = "";
  open = false;
  get results(): Row[] {
    const digits = onlyDigits(this.q);
    return this.s.clients
      .filter(
        (c) =>
          matches(this.q, c["name"], c["document"]) ||
          (digits.length > 0 && onlyDigits(c["document"]).includes(digits)),
      )
      .slice(0, 8);
  }
  doc = (c: Row) => maskDocument(String(c["document"] ?? "")) || "—";
  pick(c: Row) {
    this.s.clientDrawer = c;
    this.close();
  }
  create() {
    openClient(this.s, undefined, (id) => {
      const created = this.s.clients.find((c) => c["id"] === id);
      if (created) this.s.clientDrawer = created;
    });
    this.close();
  }
  first() {
    const c = this.results[0];
    if (c) this.pick(c);
  }
  onEscape(e: Event) {
    e.stopPropagation();
    this.close();
  }
  close() {
    this.open = false;
    this.q = "";
  }
  @HostListener("document:mousedown", ["$event"])
  outside(e: MouseEvent) {
    if (!this.host.nativeElement.contains(e.target as Node)) this.open = false;
  }
  @HostListener("window:scroll")
  @HostListener("window:resize")
  reflow() {
    this.open = false;
  }
}
