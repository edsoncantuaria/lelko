import { Component, EventEmitter, Input, Output } from "@angular/core";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { Status } from "../ui/status";

/** Tabela de validade compartilhada por certidões e certificados. */
@Component({
  selector: "app-validity-table",
  standalone: true,
  imports: [Avatar, Icon, Menu, Status, TPipe],
  template: `
    <div class="table-wrap">
      <table class="table">
        <thead>
          <tr>
            <th>{{ "common.client" | t }}</th>
            <th>{{ "common.kind" | t }}</th>
            <th class="hide-sm">{{ detailLabel | t }}</th>
            <th class="num">{{ "common.validUntil" | t }}</th>
            <th>{{ "common.status" | t }}</th>
            <th>
              <span class="sr-only">{{ "common.actions" | t }}</span>
            </th>
          </tr>
        </thead>
        <tbody>
          @for (r of rows; track r["id"]) {
            <tr>
              <td>
                <div class="cell-main">
                  <app-avatar
                    [src]="r['clientLogo']"
                    [name]="r['clientName']"
                    [size]="26"
                  />
                  <button
                    type="button"
                    class="link-btn"
                    (click)="client.emit(r)"
                  >
                    {{ r["clientName"] }}
                  </button>
                </div>
              </td>
              <td>{{ kindPrefix + r["kind"] | t }}</td>
              <td class="hide-sm muted">{{ r[detailKey] || "—" }}</td>
              <td class="num">{{ dateOf(r) }}</td>
              <td>
                <app-status [state]="r['state']" />
                <span class="cell-sub">{{ days(r) }}</span>
              </td>
              <td class="actions">
                @if (downloadable && r["dataName"]) {
                  <button
                    type="button"
                    class="btn btn-text"
                    (click)="download.emit(r)"
                  >
                    <app-icon name="download" [size]="15" />{{
                      "common.download" | t
                    }}
                  </button>
                }
                <app-menu
                  [label]="'common.moreActions' | t"
                  [items]="menu(r)"
                />
              </td>
            </tr>
          } @empty {
            <tr>
              <td colspan="6" class="muted">{{ "common.noResults" | t }}</td>
            </tr>
          }
        </tbody>
      </table>
    </div>
  `,
})
export class ValidityTable {
  @Input() rows: Row[] = [];
  @Input() kindPrefix = "";
  @Input() detailKey = "number";
  @Input() detailLabel = "ctd.number";
  @Input() downloadable = false;
  @Input() lang = "pt";
  @Input() t: (
    key: string,
    params?: Record<string, string | number>,
  ) => string = (k) => k;
  @Input() fmt: (value: unknown) => string = String;
  @Output() client = new EventEmitter<Row>();
  @Output() download = new EventEmitter<Row>();
  @Output() edit = new EventEmitter<Row>();
  @Output() remove = new EventEmitter<Row>();
  dateOf = (r: Row) => this.fmt(r["expiresAt"]);
  days(r: Row) {
    const n = Number(r["daysLeft"]);
    return n < 0
      ? this.t("validity.expiredAgo", { n: -n })
      : this.t("validity.daysLeft", { n });
  }
  menu(r: Row): MenuItem[] {
    return [
      {
        label: this.t("common.edit"),
        icon: "edit",
        run: () => this.edit.emit(r),
      },
      {
        label: this.t("common.delete"),
        icon: "trash",
        danger: true,
        run: () => this.remove.emit(r),
      },
    ];
  }
}
