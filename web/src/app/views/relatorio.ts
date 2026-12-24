import { Component } from "@angular/core";
import { EXPORTS, exportBackup, exportCsv } from "../actions/account";
import { tabKeydown } from "../core/a11y";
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

type Tab = "clients" | "responsible" | "fees" | "validity";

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
        <div class="head-actions">
          <button type="button" class="btn btn-ghost" (click)="print()">
            <app-icon name="print" [size]="16" />{{ "rep.print" | t }}
          </button>
          <button type="button" class="btn btn-primary" (click)="backup()">
            <app-icon name="download" [size]="16" />{{ "export.backup" | t }}
          </button>
        </div>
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
      @if (rangeError) {
        <p class="inline-error" role="alert">
          <app-icon name="alert" [size]="15" />{{ rangeError }}
        </p>
      }

      <div class="exports panel">
        @for (k of exports; track k) {
          <button type="button" class="btn btn-ghost" (click)="csv(k)">
            <app-icon name="download" [size]="15" />{{ "export.k." + k | t }}
          </button>
        }
        <button type="button" class="btn btn-text" (click)="backupFiles()">
          {{ "export.backupFiles" | t }} <app-icon name="arrow" [size]="14" />
        </button>
      </div>

      @if (s.reportLoading && !r) {
        <p class="muted loading" role="status">{{ "common.loading" | t }}…</p>
      }
      @if (s.reportError && !rangeError) {
        <div class="error-box" role="alert">
          <span><app-icon name="alert" [size]="16" />{{ s.reportError }}</span>
          <button type="button" class="btn btn-ghost" (click)="retry()">
            {{ "common.retry" | t }}
          </button>
        </div>
      }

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

        <div
          class="tabs"
          role="tablist"
          [attr.aria-label]="'nav.relatorio' | t"
        >
          @for (k of tabs; track k) {
            <button
              type="button"
              role="tab"
              [attr.id]="'rep-tab-' + k"
              [attr.aria-selected]="tab === k"
              [attr.aria-controls]="'rep-panel-' + k"
              [attr.tabindex]="tab === k ? 0 : -1"
              (click)="tab = k"
              (keydown)="onTabKey($event)"
            >
              {{ tabLabel(k) | t }}
            </button>
          }
          @if (s.reportLoading) {
            <span class="muted loading-inline" role="status"
              >{{ "common.loading" | t }}…</span
            >
          }
        </div>

        <div
          id="rep-panel-clients"
          role="tabpanel"
          aria-labelledby="rep-tab-clients"
          [hidden]="tab !== 'clients'"
        >
          <div class="tab-panel-head">
            <h2>{{ "rep.byClient" | t }}</h2>
          </div>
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

        <div
          id="rep-panel-responsible"
          role="tabpanel"
          aria-labelledby="rep-tab-responsible"
          [hidden]="tab !== 'responsible'"
        >
          <div class="tab-panel-head">
            <h2>{{ "rep.byResponsible" | t }}</h2>
          </div>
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

        <div
          id="rep-panel-fees"
          role="tabpanel"
          aria-labelledby="rep-tab-fees"
          [hidden]="tab !== 'fees'"
        >
          <div class="tab-panel-head">
            <h2>{{ "nav.honorarios" | t }}</h2>
          </div>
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
        </div>

        <div
          id="rep-panel-validity"
          role="tabpanel"
          aria-labelledby="rep-tab-validity"
          [hidden]="tab !== 'validity'"
        >
          <div class="tab-panel-head">
            <h2>{{ "rep.validity" | t }}</h2>
          </div>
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
        </div>
      }
    </section>
  `,
  styles: [
    `
      .stats {
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        margin-bottom: 14px;
      }
      .stats.three {
        grid-template-columns: repeat(3, 1fr);
      }
      .stats > div {
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .stats > div + div {
        border-left: 1px solid var(--hair);
      }
      .stats span {
        font: 500 10.5px/1.5 var(--font-mono);
        color: var(--muted);
        letter-spacing: 0.08em;
        text-transform: uppercase;
      }
      .stats strong {
        font-size: 24px;
        font-weight: 600;
        line-height: 1.2;
        letter-spacing: -0.03em;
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
      .alerts {
        list-style: none;
        margin: 0;
        padding: 0;
        background: var(--card);
        border: 1px solid var(--hair);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-card);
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
        align-items: center;
        gap: 8px;
        padding: 12px 14px;
        margin-bottom: 14px;
      }
      .exports .btn {
        min-height: 32px;
      }
      .inline-error {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 12px;
        color: var(--late);
        font-weight: 500;
      }
      .error-box {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex-wrap: wrap;
        padding: 12px 14px;
        margin: 10px 0;
        border: 1px solid var(--late-line);
        border-radius: var(--radius-lg);
        background: var(--late-soft);
        color: var(--late-hover);
      }
      .error-box span {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .loading {
        margin: 8px 0 12px;
      }
      .loading-inline {
        margin-left: 8px;
        font-size: 12px;
        align-self: center;
      }
      @media (max-width: 899px) {
        .stats,
        .stats.three {
          grid-template-columns: 1fr 1fr;
        }
        .stats > div + div:nth-child(odd) {
          border-left: 0;
        }
        .stats > div:nth-child(n + 3) {
          border-top: 1px solid var(--hair);
        }
        .toolbar app-date {
          flex: 1 1 140px;
          min-width: 140px;
        }
      }
    `,
  ],
})
export class RelatorioView extends ViewBase {
  exports = EXPORTS;
  tab: Tab = "clients";
  tabs: Tab[] = ["clients", "responsible", "fees", "validity"];
  onTabKey(e: KeyboardEvent) {
    tabKeydown(e, this.tabs, this.tab, (k) => (this.tab = k as Tab));
  }
  tabLabel(k: Tab) {
    return k === "clients"
      ? "rep.tabClients"
      : k === "responsible"
        ? "rep.tabResponsible"
        : k === "fees"
          ? "rep.tabFees"
          : "rep.validity";
  }
  get r(): Report | null {
    return this.s.report as Report | null;
  }
  get rangeError() {
    return this.s.reportFrom &&
      this.s.reportTo &&
      this.s.reportFrom > this.s.reportTo
      ? this.text("form.reportRange")
      : "";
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
    if (this.rangeError) return;
    void this.s.loadReport();
  }
  retry() {
    void this.s.loadReport();
  }
  print() {
    window.print();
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
