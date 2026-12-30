import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  deleteObligation,
  deliverObligation,
  editObligation,
  generateObligations,
  newObligation,
  reopenObligation,
  rescheduleObligation,
  sendReminders,
  startObligation,
  waiveObligation,
} from "../actions/obligations";
import { exportCsv } from "../actions/account";
import {
  alerts,
  competenceObligations,
  isDoneObligation,
  isOpenObligation,
  matches,
} from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { Shuffle } from "../ui/shuffle";
import { Status } from "../ui/status";
import { ViewBase } from "./view-base";

type Filter = "all" | "open" | "late" | "done";

/** Mesa de competência: o que vence e o que foi entregue no mês escolhido. */
@Component({
  selector: "app-mesa",
  standalone: true,
  imports: [FormsModule, Avatar, Icon, Menu, Shuffle, Status, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "mesa.title" | t }}</h1>
          <p class="sub">{{ "mesa.sub" | t: { month: s.competenceText } }}</p>
        </div>
        <div class="head-actions">
          <app-menu [label]="'common.moreActions' | t" [items]="headMenu" />
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="generating"
            (click)="generate()"
          >
            <app-icon name="stamp" [size]="16" />{{
              "ob.generateFor" | t: { month: s.competenceText }
            }}
          </button>
        </div>
      </header>

      @if (warnCount) {
        <p class="notice" role="status">
          <app-icon name="alert" [size]="16" />
          {{ "mesa.expiring" | t: { n: warnCount } }}
          <button type="button" class="btn-text btn" (click)="s.go(alertView)">
            {{ "mesa.seeThem" | t }} <app-icon name="arrow" [size]="14" />
          </button>
        </p>
      }

      <div class="stats panel" aria-live="polite">
        <div>
          <span>{{ "mesa.open" | t }}</span><strong
            ><app-shuffle [text]="'' + open"
          /></strong>
        </div>
        <div>
          <span>{{ "mesa.late" | t }}</span><strong [class.bad]="late"
            ><app-shuffle [text]="'' + late"
          /></strong>
        </div>
        <div>
          <span>{{ "mesa.delivered" | t }}</span><strong
            ><app-shuffle [text]="'' + done"
          /></strong>
        </div>
        <div>
          <span>{{ "mesa.progress" | t }}</span>
          <strong><app-shuffle [text]="percent + '%'" /></strong>
          <i class="bar"
            ><i [style.transform]="'scaleX(' + percent / 100 + ')'"></i
          ></i>
        </div>
      </div>

      <div class="toolbar">
        <input
          class="input grow"
          type="search"
          [attr.aria-label]="'common.search' | t"
          [placeholder]="'mesa.searchPh' | t"
          [(ngModel)]="q"
        />
        <div class="seg" role="group" [attr.aria-label]="'common.filter' | t">
          @for (f of filters; track f) {
            <button
              type="button"
              [attr.aria-pressed]="filter === f"
              (click)="filter = f"
            >
              {{ "mesa.f." + f | t }}
            </button>
          }
        </div>
      </div>

      @if (!s.clients.length) {
        <div class="empty">
          <h2>{{ "mesa.noClients" | t }}</h2>
          <p>{{ "mesa.noClientsBody" | t }}</p>
          <button
            type="button"
            class="btn btn-primary"
            (click)="s.go('clientes')"
          >
            {{ "cl.new" | t }}
          </button>
        </div>
      } @else if (!all.length) {
        <div class="empty">
          <h2>{{ "mesa.empty" | t: { month: s.competenceText } }}</h2>
          <p>{{ "mesa.emptyBody" | t }}</p>
          <button
            type="button"
            class="btn btn-primary"
            [disabled]="generating"
            (click)="generate()"
          >
            {{ "ob.generateFor" | t: { month: s.competenceText } }}
          </button>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ "common.client" | t }}</th>
                <th>{{ "ob.name" | t }}</th>
                <th>{{ "ob.due" | t }}</th>
                <th>{{ "common.status" | t }}</th>
                <th class="hide-sm">{{ "common.responsible" | t }}</th>
                <th>
                  <span class="sr-only">{{ "common.actions" | t }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (o of rows; track o["id"]) {
                <tr
                  [class.struck]="
                    o['state'] === 'entregue' ||
                    o['state'] === 'entregue_atrasada'
                  "
                >
                  <td>
                    <div class="cell-main">
                      <app-avatar
                        [src]="o['clientLogo']"
                        [name]="o['clientName']"
                        [size]="28"
                      />
                      <span>
                        <button
                          type="button"
                          class="link-btn"
                          (click)="openClient(o)"
                        >
                          {{ o["clientName"] }}
                        </button>
                        <span class="cell-sub">{{
                          "regime." + o["regime"] | t
                        }}</span>
                      </span>
                    </div>
                  </td>
                  <td>
                    {{ o["name"] }}
                    @if (o["protocol"]) {
                      <span class="cell-sub mono"
                        >{{ "ob.protocol" | t }}: {{ o["protocol"] }}</span
                      >
                    }
                  </td>
                  <td class="num">{{ date(o["dueDate"]) }}</td>
                  <td><app-status [state]="o['state']" /></td>
                  <td class="hide-sm muted">
                    {{ o["responsibleName"] || "—" }}
                  </td>
                  <td class="actions">
                    @if (isOpen(o)) {
                      <button
                        type="button"
                        class="btn btn-ghost sm"
                        (click)="deliver(o)"
                      >
                        {{ "ob.deliver" | t }}
                      </button>
                    }
                    <app-menu
                      [label]="'common.moreActions' | t"
                      [items]="rowMenu(o)"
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
  styles: [
    `
      .stats {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        margin-bottom: 14px;
      }
      .stats > div {
        padding: 16px 18px;
        display: flex;
        flex-direction: column;
        gap: 2px;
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
        font-size: 30px;
        font-weight: 600;
        line-height: 1.2;
        letter-spacing: -0.03em;
      }
      .stats strong.bad {
        color: var(--late);
      }
      .stats .bar {
        margin-top: 6px;
      }
      .notice {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        margin: 0 0 14px;
        padding: 8px 12px;
        background: var(--warn-soft);
        border: 1px solid var(--warn-line);
        border-radius: var(--radius-lg);
        color: #6b4600;
      }
      .sm {
        min-height: 30px;
        padding: 0 10px;
        font-size: 12.5px;
      }
      tr.struck td:nth-child(2) {
        text-decoration: line-through;
        text-decoration-color: var(--ok);
        color: var(--muted);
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
export class MesaView extends ViewBase {
  q = "";
  filter: Filter = "all";
  filters: Filter[] = ["all", "open", "late", "done"];
  get all() {
    return competenceObligations(this.s);
  }
  get open() {
    return this.all.filter(isOpenObligation).length;
  }
  get late() {
    return this.all.filter((o) => o["state"] === "atrasada").length;
  }
  get done() {
    return this.all.filter((o) =>
      ["entregue", "entregue_atrasada"].includes(String(o["state"])),
    ).length;
  }
  get percent() {
    const total = this.all.filter(
      (o) => o["state"] !== "cancelada" && o["state"] !== "dispensada",
    ).length;
    return total ? Math.round((this.done / total) * 100) : 0;
  }
  get rows(): Row[] {
    return this.all
      .filter((o) => matches(this.q, o["clientName"], o["name"], o["protocol"]))
      .filter((o) =>
        this.filter === "all"
          ? true
          : this.filter === "open"
            ? isOpenObligation(o)
            : this.filter === "late"
              ? o["state"] === "atrasada"
              : isDoneObligation(o),
      )
      .sort(
        (a, b) =>
          String(a["dueDate"]).localeCompare(String(b["dueDate"])) ||
          String(a["clientName"]).localeCompare(String(b["clientName"])),
      );
  }
  get warnCount() {
    return alerts(this.s).length;
  }
  get alertView() {
    return this.s.certidoes.some((c) => c["state"] !== "valida")
      ? "certidoes"
      : "certificados";
  }
  get headMenu(): MenuItem[] {
    return [
      {
        label: this.text("ob.new"),
        icon: "plus",
        run: () => newObligation(this.s),
      },
      {
        label: this.text("ob.sendReminders"),
        icon: "mail",
        run: () => void sendReminders(this.s),
      },
      {
        label: this.text("export.csvOb"),
        icon: "download",
        run: () => void exportCsv(this.s, "obrigacoes"),
      },
    ];
  }
  isOpen = isOpenObligation;
  get generating() {
    return this.s.isBusy("obligations.generate");
  }
  generate() {
    void generateObligations(this.s);
  }
  deliver(o: Row) {
    deliverObligation(this.s, o);
  }
  rowMenu(o: Row): MenuItem[] {
    const state = String(o["state"]);
    const open = isOpenObligation(o);
    return [
      {
        label: this.text("ob.start"),
        icon: "clock",
        hidden: !(open && o["status"] === "pendente"),
        run: () => void startObligation(this.s, o),
      },
      {
        label: this.text("ob.reschedule"),
        icon: "calendar",
        hidden: !open,
        run: () => rescheduleObligation(this.s, o),
      },
      {
        label: this.text("common.edit"),
        icon: "edit",
        run: () => editObligation(this.s, o),
      },
      {
        label: this.text("ob.reopen"),
        icon: "undo",
        hidden: ![
          "entregue",
          "entregue_atrasada",
          "dispensada",
          "cancelada",
        ].includes(state),
        run: () => void reopenObligation(this.s, o),
      },
      {
        label: this.text("ob.waive"),
        icon: "minus",
        hidden: !open,
        run: () => waiveObligation(this.s, o, "dispensada"),
      },
      {
        label: this.text("ob.cancel"),
        icon: "ban",
        hidden: !open,
        danger: true,
        run: () => waiveObligation(this.s, o, "cancelada"),
      },
      {
        label: this.text("common.delete"),
        icon: "trash",
        danger: true,
        run: () => deleteObligation(this.s, o),
      },
    ];
  }
}
