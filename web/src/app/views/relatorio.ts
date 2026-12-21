import { Component } from "@angular/core";
import { EXPORTS, exportBackup, exportCsv } from "../actions/account";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { DatePicker } from "../ui/datepicker";
import { Icon } from "../ui/icon";
import { Shuffle } from "../ui/shuffle";
import { ViewBase } from "./view-base";

interface Report {
  total: number;
  delivered: number;
  deliveredLate: number;
  late: number;
  open: number;
  byClient: Row[];
  byResponsible: Row[];
  fees: {
    billedCents: number;
    receivedCents: number;
    overdueCents: number;
    overdueCount: number;
  };
  expiringCertidoes: Row[];
  expiringCertificates: Row[];
}

/** Relatório do escritório: entregas por cliente e responsável, honorários, validades e exportação. */
@Component({
  selector: "app-relatorio",
  standalone: true,
  imports: [DatePicker, Icon, Shuffle, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.relatorio" | t }}</h1>
          <p class="sub">{{ "rep.sub" | t }}</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="backup()">
          <app-icon name="download" [size]="16" />{{ "export.backup" | t }}
        </button>
      </header>

      <div class="toolbar">
        <app-date
          [label]="'rep.from' | t"
          [value]="s.reportFrom"
          (valueChange)="range('from', $event)"
        />
        <span class="muted">→</span>
        <app-date
          [label]="'rep.to' | t"
          [value]="s.reportTo"
          (valueChange)="range('to', $event)"
        />
        <span class="muted">{{ "rep.rangeHint" | t }}</span>
      </div>

      @if (r) {
        <div class="stats panel" aria-live="polite">
          <div>
            <span>{{ "rep.total" | t }}</span><strong
              ><app-shuffle [text]="'' + r.total"
            /></strong>
          </div>
          <div>
            <span>{{ "mesa.delivered" | t }}</span><strong class="ok"
              ><app-shuffle [text]="'' + r.delivered"
            /></strong>
          </div>
          <div>
            <span>{{ "st.deliveredLate" | t }}</span><strong
              ><app-shuffle [text]="'' + r.deliveredLate"
            /></strong>
          </div>
          <div>
            <span>{{ "mesa.late" | t }}</span><strong [class.bad]="r.late"
              ><app-shuffle [text]="'' + r.late"
            /></strong>
          </div>
          <div>
            <span>{{ "mesa.open" | t }}</span><strong
              ><app-shuffle [text]="'' + r.open"
            /></strong>
          </div>
        </div>

        <div class="split">
          <div>
            <h2 class="block-title">{{ "rep.byClient" | t }}</h2>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{{ "common.client" | t }}</th>
                    <th class="num">{{ "rep.total" | t }}</th>
                    <th class="num">{{ "mesa.delivered" | t }}</th>
                    <th class="num">{{ "mesa.late" | t }}</th>
                    <th class="num">{{ "mesa.open" | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (g of r.byClient; track g["name"]) {
                    <tr>
                      <td>{{ g["name"] }}</td>
                      <td class="num">{{ g["total"] }}</td>
                      <td class="num">{{ g["delivered"] }}</td>
                      <td
                        class="num"
                        [style.color]="g['late'] ? 'var(--late)' : ''"
                      >
                        {{ g["late"] }}
                      </td>
                      <td class="num">{{ g["open"] }}</td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="5" class="muted">
                        {{ "common.noResults" | t }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
          <div>
            <h2 class="block-title">{{ "rep.byResponsible" | t }}</h2>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{{ "common.responsible" | t }}</th>
                    <th class="num">{{ "rep.total" | t }}</th>
                    <th class="num">{{ "mesa.delivered" | t }}</th>
                    <th class="num">{{ "mesa.late" | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (g of r.byResponsible; track g["name"]) {
                    <tr>
                      <td>{{ g["name"] }}</td>
                      <td class="num">{{ g["total"] }}</td>
                      <td class="num">{{ g["delivered"] }}</td>
                      <td
                        class="num"
                        [style.color]="g['late'] ? 'var(--late)' : ''"
                      >
                        {{ g["late"] }}
                      </td>
                    </tr>
                  } @empty {
                    <tr>
                      <td colspan="4" class="muted">
                        {{ "common.noResults" | t }}
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <h2 class="block-title">{{ "nav.honorarios" | t }}</h2>
        <div class="stats panel three">
          <div>
            <span>{{ "fee.billed" | t }}</span><strong>{{
              money(r.fees.billedCents)
            }}</strong>
          </div>
          <div>
            <span>{{ "fee.received" | t }}</span><strong class="ok">{{
              money(r.fees.receivedCents)
            }}</strong>
          </div>
          <div>
            <span>{{ "fee.overdue" | t }}</span><strong
              [class.bad]="r.fees.overdueCents"
              >{{ money(r.fees.overdueCents) }}</strong
            ><small>{{ r.fees.overdueCount }} {{ "rep.charges" | t }}</small>
          </div>
        </div>

        <h2 class="block-title">{{ "rep.validity" | t }}</h2>
        @if (!r.expiringCertidoes.length && !r.expiringCertificates.length) {
          <p class="muted">{{ "rep.allValid" | t }}</p>
        } @else {
          <ul class="alerts">
            @for (a of r.expiringCertidoes; track $index) {
              <li>
                <span
                  >{{ a["clientName"] }} ·
                  {{ "ctdKind." + a["kind"] | t }}</span
                ><b [class.bad]="a['state'] === 'vencida'">{{ days(a) }}</b>
              </li>
            }
            @for (a of r.expiringCertificates; track $index) {
              <li>
                <span
                  >{{ a["clientName"] }} ·
                  {{ "certKind." + a["kind"] | t }}</span
                ><b [class.bad]="a['state'] === 'vencida'">{{ days(a) }}</b>
              </li>
            }
          </ul>
        }
      }

      <h2 class="block-title">{{ "export.title" | t }}</h2>
      <p class="muted">{{ "export.body" | t }}</p>
      <div class="exports">
        @for (k of exports; track k) {
          <button type="button" class="btn btn-ghost" (click)="csv(k)">
            <app-icon name="download" [size]="15" />{{ "export.k." + k | t }}
          </button>
        }
        <button type="button" class="btn btn-text" (click)="backupFiles()">
          {{ "export.backupFiles" | t }} <app-icon name="arrow" [size]="14" />
        </button>
      </div>
    </section>
  `,
  styles: [
    `
      .stats {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
      }
      .stats.three {
        grid-template-columns: repeat(3, 1fr);
      }
      .stats > div {
        padding: 12px 16px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .stats > div + div {
        border-left: 1px solid var(--hair);
      }
      .stats span {
        font-size: 12px;
        color: var(--muted);
        font-weight: 600;
        letter-spacing: 0.03em;
        text-transform: uppercase;
      }
      .stats strong {
        font: 500 28px/1.15 var(--font-display);
        white-space: nowrap;
      }
      .stats .ok {
        color: var(--ok);
      }
      .stats .bad {
        color: var(--late);
      }
      .stats small {
        color: var(--muted);
      }
      .split {
        display: grid;
        grid-template-columns: 1fr 1fr;
        gap: 18px;
        align-items: start;
      }
      .block-title {
        font: 500 20px/1.2 var(--font-display);
        margin: 22px 0 10px;
      }
      .alerts {
        list-style: none;
        margin: 0;
        padding: 0;
        background: #fff;
        border: 1px solid var(--hair);
        border-radius: 8px;
      }
      .alerts li {
        display: flex;
        justify-content: space-between;
        gap: 12px;
        padding: 9px 14px;
        border-top: 1px solid var(--hair);
      }
      .alerts li:first-child {
        border-top: 0;
      }
      .alerts .bad {
        color: var(--late);
      }
      .exports {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
      }
      @media (max-width: 899px) {
        .stats,
        .stats.three {
          grid-template-columns: 1fr 1fr;
        }
        .stats > div:nth-child(odd) {
          border-left: 0;
        }
        .split {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class RelatorioView extends ViewBase {
  exports = EXPORTS;
  get r(): Report | null {
    return this.s.report as Report | null;
  }
  days(a: Row) {
    const n = Number(a["daysLeft"]);
    return n < 0
      ? this.text("validity.expiredAgo", { n: -n })
      : this.text("validity.daysLeft", { n });
  }
  range(which: "from" | "to", value: string) {
    if (which === "from") this.s.reportFrom = value;
    else this.s.reportTo = value;
    void this.s.guard(() => this.s.loadReport());
  }
  csv(kind: string) {
    void exportCsv(this.s, kind);
  }
  backup() {
    void exportBackup(this.s, false);
  }
  backupFiles() {
    void exportBackup(this.s, true);
  }
}
