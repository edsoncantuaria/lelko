import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  cancelCharge,
  downloadReceipt,
  generateFees,
  openContract,
  openPay,
  openReadjust,
  openReceipt,
  reopenCharge,
} from "../actions/fees";
import { exportCsv } from "../actions/account";
import { openClient as openClientModal } from "../actions/clients";
import { tabKeydown } from "../core/a11y";
import { clientOptions, matches } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Option, Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Combobox } from "../ui/combobox";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { Shuffle } from "../ui/shuffle";
import { Status } from "../ui/status";
import { ViewBase } from "./view-base";

type Tab = "charges" | "contracts" | "receipts";

/** Honorários: contratos mensais, cobranças por competência, recebimento parcial e recibo. */
@Component({
  selector: "app-honorarios",
  standalone: true,
  imports: [FormsModule, Avatar, Combobox, Icon, Menu, Shuffle, Status, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.honorarios" | t }}</h1>
          <p class="sub">{{ "fee.sub" | t }}</p>
        </div>
        <div class="head-actions">
          <app-menu [label]="'common.moreActions' | t" [items]="headMenu" />
        </div>
      </header>

      <div class="stats panel" aria-live="polite">
        <div>
          <span>{{ "fee.billed" | t }}</span><strong
            ><app-shuffle [text]="money(billed)"
          /></strong>
        </div>
        <div>
          <span>{{ "fee.received" | t }}</span><strong class="ok"
            ><app-shuffle [text]="money(received)"
          /></strong>
        </div>
        <div>
          <span>{{ "fee.toReceive" | t }}</span><strong
            ><app-shuffle [text]="money(billed - received)"
          /></strong>
        </div>
        <div>
          <span>{{ "fee.overdue" | t }}</span><strong [class.bad]="overdue"
            ><app-shuffle [text]="money(overdue)"
          /></strong>
        </div>
      </div>

      <div class="tabs" role="tablist" [attr.aria-label]="'nav.honorarios' | t">
        @for (k of tabs; track k) {
          <button
            type="button"
            role="tab"
            [attr.id]="'tab-' + k"
            [attr.aria-selected]="tab === k"
            [attr.aria-controls]="'panel-' + k"
            [attr.tabindex]="tab === k ? 0 : -1"
            (click)="tab = k"
            (keydown)="onTabKey($event)"
          >
            {{
              "fee.tab" +
                (k === "charges"
                  ? "Charges"
                  : k === "contracts"
                    ? "Contracts"
                    : "Receipts") | t
            }}
            <span class="count">{{ count(k) }}</span>
          </button>
        }
      </div>

      <div
        id="panel-charges"
        role="tabpanel"
        aria-labelledby="tab-charges"
        [hidden]="tab !== 'charges'"
      >
        <div class="tab-panel-head">
          <div class="toolbar grow">
            <input
              class="input grow"
              type="search"
              [attr.aria-label]="'common.search' | t"
              [placeholder]="'fee.searchPh' | t"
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
            <div
              class="seg"
              role="group"
              [attr.aria-label]="'common.competence' | t"
            >
              <button
                type="button"
                [attr.aria-pressed]="!all"
                (click)="all = false"
              >
                {{ s.competenceText }}
              </button>
              <button
                type="button"
                [attr.aria-pressed]="all"
                (click)="all = true"
              >
                {{ "fee.allCompetences" | t }}
              </button>
            </div>
          </div>
          <div class="actions-row">
            <button type="button" class="btn btn-ghost" (click)="newContract()">
              <app-icon name="plus" [size]="15" />{{ "fee.newContract" | t }}
            </button>
            <button
              type="button"
              class="btn btn-primary"
              [disabled]="generating"
              (click)="generate()"
            >
              <app-icon name="wallet" [size]="16" />{{
                "fee.generateFor" | t: { month: s.competenceText }
              }}
            </button>
          </div>
        </div>
        @if (!s.contracts.length) {
          <div class="empty">
            <h2>{{ "fee.noContracts" | t }}</h2>
            <p>{{ "fee.noContractsBody" | t }}</p>
          </div>
        } @else {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>{{ "common.client" | t }}</th>
                  <th class="hide-sm">{{ "common.competence" | t }}</th>
                  <th class="num">{{ "ob.due" | t }}</th>
                  <th class="num">{{ "fee.amount" | t }}</th>
                  <th class="num hide-sm">{{ "fee.paid" | t }}</th>
                  <th>{{ "common.status" | t }}</th>
                  <th>
                    <span class="sr-only">{{ "common.actions" | t }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (f of charges; track f["id"]) {
                  <tr [class.struck]="f['status'] === 'cancelada'">
                    <td>
                      <div class="cell-main">
                        <app-avatar
                          [src]="f['clientLogo']"
                          [name]="f['clientName']"
                          [size]="26"
                        />
                        <button
                          type="button"
                          class="link-btn"
                          (click)="openClient(f)"
                        >
                          {{ f["clientName"] }}
                        </button>
                      </div>
                    </td>
                    <td class="hide-sm num">{{ f["competence"] }}</td>
                    <td class="num">{{ date(f["dueDate"]) }}</td>
                    <td class="num">{{ money(f["amountCents"]) }}</td>
                    <td class="num hide-sm">
                      {{ money(f["paidCents"]) }}
                    </td>
                    <td><app-status [state]="f['status']" /></td>
                    <td class="actions">
                      @if (canReceive(f)) {
                        <button
                          type="button"
                          class="btn btn-ghost sm"
                          (click)="pay(f)"
                        >
                          {{ "fee.receive" | t }}
                        </button>
                      }
                      <app-menu
                        [label]="'common.moreActions' | t"
                        [items]="chargeMenu(f)"
                      />
                    </td>
                  </tr>
                } @empty {
                  <tr>
                    <td colspan="7" class="muted">
                      {{ "fee.noCharges" | t: { month: s.competenceText } }}
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>

      <div
        id="panel-contracts"
        role="tabpanel"
        aria-labelledby="tab-contracts"
        [hidden]="tab !== 'contracts'"
      >
        <div class="tab-panel-head">
          <h2>{{ "fee.contracts" | t }}</h2>
          <div class="actions-row">
            <button
              type="button"
              class="btn btn-primary"
              (click)="newContract()"
            >
              <app-icon name="plus" [size]="15" />{{ "fee.newContract" | t }}
            </button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ "common.client" | t }}</th>
                <th class="num">{{ "fee.monthly" | t }}</th>
                <th class="num hide-sm">{{ "fee.dueDay" | t }}</th>
                <th class="num hide-sm">
                  {{ "fee.readjustPercent" | t }}
                </th>
                <th>
                  <span class="sr-only">{{ "common.actions" | t }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (c of s.contracts; track c["id"]) {
                <tr>
                  <td>
                    <div class="cell-main">
                      <app-avatar
                        [src]="c['clientLogo']"
                        [name]="c['clientName']"
                        [size]="26"
                      /><button
                        type="button"
                        class="link-btn"
                        (click)="openClient(c)"
                      >
                        {{ c["clientName"] }}
                      </button>
                    </div>
                  </td>
                  <td class="num">{{ money(c["monthlyCents"]) }}</td>
                  <td class="num hide-sm">{{ c["dueDay"] }}</td>
                  <td class="num hide-sm">{{ c["readjustPercent"] }}%</td>
                  <td class="actions">
                    <app-menu
                      [label]="'common.moreActions' | t"
                      [items]="contractMenu(c)"
                    />
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="5" class="muted">
                    {{ "fee.noContracts" | t }}
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div
        id="panel-receipts"
        role="tabpanel"
        aria-labelledby="tab-receipts"
        [hidden]="tab !== 'receipts'"
      >
        <div class="tab-panel-head">
          <h2>{{ "fee.receipts" | t }}</h2>
          <div class="actions-row">
            <button
              type="button"
              class="btn btn-ghost"
              (click)="exportReceipts()"
            >
              <app-icon name="download" [size]="15" />{{
                "export.csvReceipts" | t
              }}
            </button>
          </div>
        </div>
        @if (!receipts.length) {
          <p class="muted">{{ "fee.noReceipts" | t }}</p>
        } @else {
          <div class="table-wrap">
            <table class="table">
              <thead>
                <tr>
                  <th>{{ "fee.receiptNo" | t }}</th>
                  <th>{{ "common.client" | t }}</th>
                  <th class="num">{{ "fee.paidOn" | t }}</th>
                  <th class="num">{{ "fee.amountReceived" | t }}</th>
                  <th class="num hide-sm">{{ "fee.balance" | t }}</th>
                  <th>
                    <span class="sr-only">{{ "common.actions" | t }}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                @for (p of receipts; track p["id"]) {
                  <tr>
                    <td>
                      <strong>{{ p["number"] }}</strong>
                    </td>
                    <td>{{ clientName(p) }}</td>
                    <td class="num">{{ date(p["paidOn"]) }}</td>
                    <td class="num">{{ money(p["amountCents"]) }}</td>
                    <td class="num hide-sm">
                      {{ money(p["balanceCents"]) }}
                    </td>
                    <td class="actions">
                      <button
                        type="button"
                        class="btn btn-text"
                        (click)="view(p)"
                      >
                        <app-icon name="print" [size]="15" />{{
                          "fee.openReceipt" | t
                        }}
                      </button>
                      <button
                        type="button"
                        class="btn btn-text"
                        (click)="download(p)"
                      >
                        <app-icon name="download" [size]="15" />{{
                          "common.download" | t
                        }}
                      </button>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
      </div>
    </section>
  `,
  styles: [
    `
      .stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        margin-bottom: 18px;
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
      .tab-panel-head {
        align-items: flex-start;
      }
      .tab-panel-head .toolbar {
        flex: 1;
        margin-bottom: 0;
      }
      tr.struck td {
        color: var(--muted);
      }
      tr.struck td:nth-child(4) {
        text-decoration: line-through;
      }
      .sm {
        min-height: 30px;
        padding: 0 10px;
        font-size: 12.5px;
      }
      @media (max-width: 899px) {
        .stats {
          grid-template-columns: 1fr 1fr;
        }
        .stats > div + div:nth-child(3) {
          border-left: 0;
        }
        .stats > div:nth-child(n + 3) {
          border-top: 1px solid var(--hair);
        }
      }
    `,
  ],
})
export class HonorariosView extends ViewBase {
  tab: Tab = "charges";
  tabs: Tab[] = ["charges", "contracts", "receipts"];
  all = false;
  q = "";
  clientId = "";
  onTabKey(e: KeyboardEvent) {
    tabKeydown(e, this.tabs, this.tab, (k) => (this.tab = k as Tab));
  }
  count(k: Tab) {
    if (k === "contracts") return this.s.contracts.length;
    if (k === "receipts") return this.s.payments.length;
    return this.s.feeCharges.length;
  }
  get generating() {
    return this.s.isBusy("fees.generate");
  }
  get clients(): Option[] {
    return [
      { value: "", label: this.text("common.allClients") },
      ...clientOptions(this.s),
    ];
  }
  createClient() {
    openClientModal(this.s, undefined, (id) => (this.clientId = id));
  }
  get charges(): Row[] {
    return this.s.feeCharges
      .filter((f) => this.all || f["competence"] === this.s.competence)
      .filter((f) => !this.clientId || f["clientId"] === this.clientId)
      .filter((f) => matches(this.q, f["clientName"], f["competence"]))
      .sort(
        (a, b) =>
          String(b["competence"]).localeCompare(String(a["competence"])) ||
          String(a["clientName"]).localeCompare(String(b["clientName"])),
      );
  }
  private live = () => this.charges.filter((f) => f["status"] !== "cancelada");
  get billed() {
    return (
      this.live().reduce((n, f) => n + Number(f["amountCents"]), 0) +
      this.charges
        .filter((f) => f["status"] === "cancelada")
        .reduce((n, f) => n + Number(f["paidCents"]), 0)
    );
  }
  get received() {
    return this.charges.reduce((n, f) => n + Number(f["paidCents"]), 0);
  }
  get overdue() {
    return this.charges
      .filter((f) =>
        ["vencido", "parcial_vencido"].includes(String(f["status"])),
      )
      .reduce((n, f) => n + Number(f["balanceCents"]), 0);
  }
  get receipts(): Row[] {
    return [...this.s.payments].sort((a, b) =>
      String(b["number"]).localeCompare(String(a["number"])),
    );
  }
  clientName = (p: Row) => String(this.clientOf(p)?.["name"] ?? "—");
  canReceive = (f: Row) =>
    f["status"] !== "recebido" &&
    f["status"] !== "cancelada" &&
    Number(f["balanceCents"]) > 0;
  get headMenu(): MenuItem[] {
    return [
      {
        label: this.text("fee.newContract"),
        icon: "plus",
        run: () => this.newContract(),
      },
      {
        label: this.text("export.csvFees"),
        icon: "download",
        run: () => this.exportFees(),
      },
      {
        label: this.text("export.csvReceipts"),
        icon: "receipt",
        run: () => this.exportReceipts(),
      },
    ];
  }
  generate() {
    void generateFees(this.s);
  }
  exportFees() {
    void exportCsv(this.s, "honorarios");
  }
  exportReceipts() {
    void exportCsv(this.s, "recibos");
  }
  newContract() {
    openContract(this.s);
  }
  pay(f: Row) {
    openPay(this.s, f);
  }
  view(p: Row) {
    openReceipt(p["id"]);
  }
  download(p: Row) {
    void downloadReceipt(this.s, p["id"]);
  }
  chargeMenu(f: Row): MenuItem[] {
    const canceled = f["status"] === "cancelada";
    return [
      {
        label: this.text("fee.cancelCharge"),
        icon: "ban",
        danger: true,
        hidden: canceled || f["status"] === "recebido",
        run: () => cancelCharge(this.s, f),
      },
      {
        label: this.text("fee.reopenCharge"),
        icon: "undo",
        hidden: !canceled,
        run: () => void reopenCharge(this.s, f),
      },
    ];
  }
  contractMenu(c: Row): MenuItem[] {
    return [
      {
        label: this.text("common.edit"),
        icon: "edit",
        run: () => openContract(this.s, c),
      },
      {
        label: this.text("fee.readjust"),
        icon: "gauge",
        run: () => openReadjust(this.s, c),
      },
    ];
  }
}
