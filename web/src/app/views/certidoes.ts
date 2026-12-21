import { Component } from "@angular/core";
import {
  deleteCertidao,
  downloadAttachment,
  openCertidao,
} from "../actions/files";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { Icon } from "../ui/icon";
import { ValidityTable } from "./validity-table";
import { ViewBase } from "./view-base";

@Component({
  selector: "app-certidoes",
  standalone: true,
  imports: [Icon, TPipe, ValidityTable],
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
          (remove)="remove($event)"
        />
      }
    </section>
  `,
})
export class CertidoesView extends ViewBase {
  get rows() {
    return [...this.s.certidoes].sort(
      (a, b) => Number(a["daysLeft"]) - Number(b["daysLeft"]),
    );
  }
  create() {
    openCertidao(this.s);
  }
  download(r: Row) {
    void downloadAttachment(this.s, "certidoes", r);
  }
  remove(r: Row) {
    deleteCertidao(this.s, r);
  }
}
