import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  deleteCertidao,
  downloadAttachment,
  editCertidao,
  openCertidao,
} from "../actions/files";
import { openClient as openClientModal } from "../actions/clients";
import { clientOptions, matches } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Option, Row } from "../core/types";
import { Combobox } from "../ui/combobox";
import { Icon } from "../ui/icon";
import { ValidityTable } from "./validity-table";
import { ViewBase } from "./view-base";

type Status = "all" | "valida" | "vencendo" | "vencida";

@Component({
  selector: "app-certidoes",
  standalone: true,
  imports: [FormsModule, Combobox, Icon, TPipe, ValidityTable],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.certidoes" | t }}</h1>
          <p class="sub">{{ "ctd.sub" | t }}</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="create()">
          <app-icon name="plus" [size]="16" />{{ "ctd.new" | t }}
        </button>
      </header>
      @if (!s.certidoes.length) {
        <div class="empty">
          <h2>{{ "ctd.empty" | t }}</h2>
          <p>{{ "ctd.emptyBody" | t }}</p>
          <button type="button" class="btn btn-primary" (click)="create()">
            {{ "ctd.new" | t }}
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
          kindPrefix="ctdKind."
          detailKey="number"
          detailLabel="ctd.number"
          [downloadable]="true"
          [t]="text"
          [fmt]="date"
          (client)="openClient($event)"
          (download)="download($event)"
          (edit)="edit($event)"
          (remove)="remove($event)"
        />
      }
    </section>
  `,
})
export class CertidoesView extends ViewBase {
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
    return [...this.s.certidoes]
      .filter((r) => !this.clientId || r["clientId"] === this.clientId)
      .filter((r) => this.status === "all" || r["state"] === this.status)
      .filter((r) => matches(this.q, r["clientName"], r["kind"], r["number"]))
      .sort((a, b) => Number(a["daysLeft"]) - Number(b["daysLeft"]));
  }
  create() {
    openCertidao(this.s);
  }
  download(r: Row) {
    void downloadAttachment(this.s, "certidoes", r);
  }
  edit(r: Row) {
    editCertidao(this.s, r);
  }
  remove(r: Row) {
    deleteCertidao(this.s, r);
  }
}
