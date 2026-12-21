import { Component } from "@angular/core";
import { deleteCertificate, openCertificate } from "../actions/clients";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { Icon } from "../ui/icon";
import { ValidityTable } from "./validity-table";
import { ViewBase } from "./view-base";

@Component({
  selector: "app-certificados",
  standalone: true,
  imports: [Icon, TPipe, ValidityTable],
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
        <app-validity-table
          [rows]="rows"
          kindPrefix="certKind."
          detailKey="issuer"
          detailLabel="cert.issuer"
          [t]="text"
          [fmt]="date"
          (client)="openClient($event)"
          (remove)="remove($event)"
        />
      }
    </section>
  `,
})
export class CertificadosView extends ViewBase {
  get rows() {
    return [...this.s.certificates].sort(
      (a, b) => Number(a["daysLeft"]) - Number(b["daysLeft"]),
    );
  }
  create() {
    openCertificate(this.s);
  }
  remove(r: Row) {
    deleteCertificate(this.s, r);
  }
}
