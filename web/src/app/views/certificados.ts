import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  deleteCertificate,
  editCertificate,
  openCertificate,
  openClient as openClientModal,
} from "../actions/clients";
import { clientOptions, matches } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Option, Row } from "../core/types";
import { Combobox } from "../ui/combobox";
import { Icon } from "../ui/icon";
import { ValidityTable } from "./validity-table";
import { ViewBase } from "./view-base";

type Status = "all" | "valida" | "vencendo" | "vencida";

@Component({
  selector: "app-certificados",
  standalone: true,
  imports: [FormsModule, Combobox, Icon, TPipe, ValidityTable],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.certificados" | t }}</h1>
          <p class="sub">{{ "cert.sub" | t }}</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="create()">
          <app-icon name="plus" [size]="16" />{{ "cert.new" | t }}
        </button>
      </header>
      @if (!s.certificates.length) {
        <div class="empty">
          <h2>{{ "cert.empty" | t }}</h2>
          <p>{{ "cert.emptyBody" | t }}</p>
          <button type="button" class="btn btn-primary" (click)="create()">
            {{ "cert.new" | t }}
          </button>
        </div>
      } @else {
        <div class="toolbar">
          <input
            class="input grow"
            type="search"
            [attr.aria-label]="'common.search' | t"
            [placeholder]="'validity.searchPh' | t"
            [(ngModel)]="q"
          />
          <app-combobox
            [label]="'common.client' | t"
            [options]="clients"
            [value]="clientId"
            [createLabel]="'cl.new' | t"
            (create)="createClient()"
            (valueChange)="clientId = $event"
          />
          <div class="seg" role="group" [attr.aria-label]="'common.filter' | t">
            @for (f of filters; track f) {
              <button
                type="button"
                [attr.aria-pressed]="status === f"
                (click)="status = f"
              >
                {{ label(f) | t }}
              </button>
            }
          </div>
        </div>
        <app-validity-table
          [rows]="rows"
          kindPrefix="certKind."
          detailKey="issuer"
          detailLabel="cert.issuer"
          [t]="text"
          [fmt]="date"
          (client)="openClient($event)"
          (edit)="edit($event)"
          (remove)="remove($event)"
        />
      }
    </section>
  `,
})
export class CertificadosView extends ViewBase {
  q = "";
  clientId = "";
  status: Status = "all";
  filters: Status[] = ["all", "valida", "vencendo", "vencida"];
  get clients(): Option[] {
    return [
      { value: "", label: this.text("common.allClients") },
      ...clientOptions(this.s),
    ];
  }
  createClient() {
    openClientModal(this.s, undefined, (id) => (this.clientId = id));
  }
  label(f: Status) {
    if (f === "all") return "validity.all";
    return f === "valida"
      ? "st.valid"
      : f === "vencendo"
        ? "st.expiring"
        : "st.expired";
  }
  get rows() {
    return [...this.s.certificates]
      .filter((r) => !this.clientId || r["clientId"] === this.clientId)
      .filter((r) => this.status === "all" || r["state"] === this.status)
      .filter((r) =>
        matches(
          this.q,
          r["clientName"],
          r["kind"],
          r["issuer"],
          r["serial"],
          r["holder"],
        ),
      )
      .sort((a, b) => Number(a["daysLeft"]) - Number(b["daysLeft"]));
  }
  create() {
    openCertificate(this.s);
  }
  edit(r: Row) {
    editCertificate(this.s, r);
  }
  remove(r: Row) {
    deleteCertificate(this.s, r);
  }
}
