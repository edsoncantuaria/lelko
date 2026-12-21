import { Component, ElementRef, HostListener, inject } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { maskDocument } from "../core/format";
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
    <label class="box">
      <app-icon name="search" [size]="15" />
      <input
        type="search"
        autocomplete="off"
        [attr.aria-label]="'search.label' | t"
        [placeholder]="'search.placeholder' | t"
        [(ngModel)]="q"
        (focus)="open = true"
        (keydown.escape)="close()"
        (keydown.enter)="first()"
      />
    </label>
    @if (open && q.trim()) {
      <ul class="results" role="listbox">
        @for (c of results; track c["id"]) {
          <li>
            <button type="button" role="option" (click)="pick(c)">
              <app-avatar [src]="c['logo']" [name]="c['name']" [size]="26" />
              <span>
                <strong>{{ c["name"] }}</strong>
                <small>{{ doc(c) }}</small>
              </span>
            </button>
          </li>
        } @empty {
          <li class="none">{{ "search.none" | t }}</li>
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
        min-height: 36px;
        padding: 0 10px;
        background: #fff;
        border: 1px solid var(--hair);
        border-radius: 6px;
        color: var(--muted);
      }
      .box:focus-within {
        border-color: var(--wine-700);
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
        position: absolute;
        z-index: 40;
        left: 0;
        right: 0;
        top: calc(100% + 4px);
        margin: 0;
        padding: 4px;
        list-style: none;
        background: #fff;
        border: 1px solid var(--hair);
        border-radius: 8px;
        box-shadow: 0 10px 28px rgb(42 21 28 / 14%);
        max-height: 320px;
        overflow: auto;
      }
      .results button {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 6px 8px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        text-align: left;
      }
      .results button:hover,
      .results button:focus-visible {
        background: var(--panel);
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
    `,
  ],
})
export class ClientSearch {
  s = inject(Store);
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  q = "";
  open = false;
  get results(): Row[] {
    const digits = this.q.replace(/\D/g, "");
    return this.s.clients
      .filter(
        (c) =>
          matches(this.q, c["name"], c["document"]) ||
          (digits.length > 2 &&
            String(c["document"]).replace(/\D/g, "").includes(digits)),
      )
      .slice(0, 8);
  }
  doc = (c: Row) => maskDocument(String(c["document"] ?? "")) || "—";
  pick(c: Row) {
    this.s.clientDrawer = c;
    this.close();
  }
  first() {
    const c = this.results[0];
    if (c) this.pick(c);
  }
  close() {
    this.open = false;
    this.q = "";
  }
  @HostListener("document:mousedown", ["$event"])
  outside(e: MouseEvent) {
    if (!this.host.nativeElement.contains(e.target as Node)) this.open = false;
  }
}
