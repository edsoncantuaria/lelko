import { Component } from "@angular/core";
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
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { Shuffle } from "../ui/shuffle";
import { Status } from "../ui/status";
import { ViewBase } from "./view-base";

/** Honorários: contratos mensais, cobranças por competência, recebimento parcial e recibo. */
@Component({
  selector: "app-honorarios",
  standalone: true,
  imports: [Avatar, Icon, Menu, Shuffle, Status, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.honorarios" | t }}</h1>
          <p class="sub">{{ "fee.sub" | t }}</p>
        </div>
        <div class="head-actions">
          <app-menu [label]="'common.moreActions' | t" [items]="headMenu" />
          <button type="button" class="btn btn-primary" (click)="generate()">
            <app-icon name="wallet" [size]="16" />{{
              "fee.generateFor" | t: { month: s.competenceText }
            }}
          </button>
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

      <div class="toolbar">
        <h2 class="block-title grow">{{ "fee.charges" | t }}</h2>
        <div class="seg" role="group" [attr.aria-label]="'common.filter' | t">
          <button
            type="button"
            [attr.aria-pressed]="!all"
            (click)="all = false"
          >
            {{ s.competenceText }}
          </button>
          <button type="button" [attr.aria-pressed]="all" (click)="all = true">
            {{ "fee.allCompetences" | t }}
          </button>
        </div>
      </div>
      @if (!s.contracts.length) {
        <div class="empty">
          <h2>{{ "fee.noContracts" | t }}</h2>
          <p>{{ "fee.noContractsBody" | t }}</p>
          <button type="button" class="btn btn-primary" (click)="newContract()">
            {{ "fee.newContract" | t }}
          </button>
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
                  <td class="num hide-sm">{{ money(f["paidCents"]) }}</td>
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

        <h2 class="block-title">{{ "fee.contracts" | t }}</h2>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ "common.client" | t }}</th>
                <th class="num">{{ "fee.monthly" | t }}</th>
                <th class="num hide-sm">{{ "fee.dueDay" | t }}</th>
                <th class="num hide-sm">{{ "fee.readjustPercent" | t }}</th>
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
              }
            </tbody>
          </table>
        </div>

        <h2 class="block-title">{{ "fee.receipts" | t }}</h2>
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
                    <td class="num hide-sm">{{ money(p["balanceCents"]) }}</td>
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
      }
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
        font: 500 26px/1.15 var(--font-display);
        white-space: nowrap;
      }
      .stats .ok {
        color: var(--ok);
      }
      .stats .bad {
        color: var(--late);
      }
      .block-title {
        font: 500 20px/1.2 var(--font-display);
        margin: 22px 0 10px;
      }
      .toolbar .block-title {
        margin: 0;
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
        .stats > div:nth-child(3) {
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
  all = false;
  get charges(): Row[] {
    return this.s.feeCharges
      .filter((f) => this.all || f["competence"] === this.s.competence)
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
        run: () => void exportCsv(this.s, "honorarios"),
      },
      {
        label: this.text("export.csvReceipts"),
        icon: "receipt",
        run: () => void exportCsv(this.s, "recibos"),
      },
    ];
  }
  generate() {
    void generateFees(this.s);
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
