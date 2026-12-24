import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { openCertificate, openClient, toggleClient } from "../actions/clients";
import { openContract } from "../actions/fees";
import { maskDocument, onlyDigits } from "../core/format";
import { matches } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Option, Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Combobox } from "../ui/combobox";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { ViewBase } from "./view-base";

@Component({
  selector: "app-clientes",
  standalone: true,
  imports: [FormsModule, Avatar, Combobox, Icon, Menu, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.clientes" | t }}</h1>
          <p class="sub">{{ "cl.sub" | t }}</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="create()">
          <app-icon name="plus" [size]="16" />{{ "cl.new" | t }}
        </button>
      </header>
      <div class="toolbar">
        <input
          class="input grow"
          type="search"
          [attr.aria-label]="'common.search' | t"
          [placeholder]="'cl.searchPh' | t"
          [(ngModel)]="q"
        />
        <app-combobox
          [label]="'cl.regime' | t"
          [options]="regimes"
          [value]="regime"
          (valueChange)="regime = $event"
        />
        <div class="seg" role="group" [attr.aria-label]="'common.filter' | t">
          <button
            type="button"
            [attr.aria-pressed]="!inactive"
            (click)="inactive = false"
          >
            {{ "cl.active" | t }}
          </button>
          <button
            type="button"
            [attr.aria-pressed]="inactive"
            (click)="inactive = true"
          >
            {{ "cl.inactive" | t }}
          </button>
        </div>
      </div>
      @if (!s.clients.length) {
        <div class="empty">
          <h2>{{ "cl.empty" | t }}</h2>
          <p>{{ "cl.emptyBody" | t }}</p>
          <button type="button" class="btn btn-primary" (click)="create()">
            {{ "cl.new" | t }}
          </button>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ "cl.name" | t }}</th>
                <th class="hide-sm">{{ "cl.document" | t }}</th>
                <th>{{ "cl.regime" | t }}</th>
                <th class="hide-sm">{{ "common.responsible" | t }}</th>
                <th class="num">{{ "cl.lateCount" | t }}</th>
                <th>
                  <span class="sr-only">{{ "common.actions" | t }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (c of rows; track c["id"]) {
                <tr>
                  <td>
                    <div class="cell-main">
                      <app-avatar
                        [src]="c['logo']"
                        [name]="c['name']"
                        [size]="32"
                      />
                      <span>
                        <button
                          type="button"
                          class="link-btn"
                          (click)="s.clientDrawer = c"
                        >
                          {{ c["name"] }}
                        </button>
                        <span class="cell-sub">{{
                          c["segment"] || c["email"] || ""
                        }}</span>
                      </span>
                    </div>
                  </td>
                  <td class="hide-sm num">{{ doc(c) }}</td>
                  <td>
                    <span class="chip">{{ "regime." + c["regime"] | t }}</span>
                  </td>
                  <td class="hide-sm muted">
                    {{ c["responsibleName"] || "—" }}
                  </td>
                  <td
                    class="num"
                    [style.color]="c['lateCount'] ? 'var(--late)' : ''"
                  >
                    {{ c["lateCount"] || 0 }}
                  </td>
                  <td class="actions">
                    <app-menu
                      [label]="'common.moreActions' | t"
                      [items]="menu(c)"
                    />
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="6" class="muted">
                    {{ "common.noResults" | t }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
})
export class ClientesView extends ViewBase {
  q = "";
  regime = "";
  inactive = false;
  get regimes(): Option[] {
    return [
      { value: "", label: this.text("cl.allRegimes") },
      ...["mei", "simples", "presumido", "real"].map((r) => ({
        value: r,
        label: this.text(`regime.${r}`),
      })),
    ];
  }
  get rows(): Row[] {
    return this.s.clients
      .filter((c) => !!c["active"] === !this.inactive)
      .filter((c) => !this.regime || c["regime"] === this.regime)
      .filter((c) => {
        const digits = onlyDigits(this.q);
        return (
          matches(this.q, c["name"], c["document"], c["segment"], c["email"]) ||
          (digits.length > 0 && onlyDigits(c["document"]).includes(digits))
        );
      });
  }
  doc = (c: Row) => maskDocument(String(c["document"] ?? "")) || "—";
  create() {
    openClient(this.s);
  }
  menu(c: Row): MenuItem[] {
    return [
      {
        label: this.text("common.edit"),
        icon: "edit",
        run: () => openClient(this.s, c),
      },
      {
        label: this.text("fee.newContract"),
        icon: "wallet",
        hidden: !c["active"],
        run: () => openContract(this.s, undefined, String(c["id"])),
      },
      {
        label: this.text("cert.new"),
        icon: "cert",
        hidden: !c["active"],
        run: () => openCertificate(this.s, String(c["id"])),
      },
      {
        label: this.text(c["active"] ? "cl.deactivate" : "cl.reactivate"),
        icon: c["active"] ? "ban" : "undo",
        danger: !!c["active"],
        run: () => toggleClient(this.s, c),
      },
    ];
  }
}
