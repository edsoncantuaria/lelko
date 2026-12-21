import { Component, HostListener } from "@angular/core";
import { openCertificate, openClient, toggleClient } from "../actions/clients";
import { openContract } from "../actions/fees";
import { deliverObligation, newObligation } from "../actions/obligations";
import { maskDocument } from "../core/format";
import { isOpenObligation } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { Status } from "../ui/status";
import { ViewBase } from "./view-base";

/** Ficha do cliente em gaveta: reúne obrigações, tarefas, documentos, honorário e validades. */
@Component({
  selector: "app-client-drawer",
  standalone: true,
  imports: [Avatar, Icon, Status, TPipe],
  template: `
    <div class="back" (click)="close()"></div>
    <aside
      class="drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
    >
      <header>
        <app-avatar [src]="c['logo']" [name]="c['name']" [size]="44" />
        <div>
          <h2 id="drawer-title">{{ c["name"] }}</h2>
          <p class="muted">
            {{ doc }} · {{ "regime." + c["regime"] | t
            }}{{ c["segment"] ? " · " + c["segment"] : "" }}
          </p>
        </div>
        <button
          type="button"
          class="x"
          [attr.aria-label]="'common.close' | t"
          (click)="close()"
        >
          <app-icon name="x" [size]="18" />
        </button>
      </header>

      <div class="actions">
        <button type="button" class="btn btn-primary" (click)="edit()">
          {{ "cl.edit" | t }}
        </button>
        <button type="button" class="btn btn-ghost" (click)="newOb()">
          {{ "ob.new" | t }}
        </button>
        <button type="button" class="btn btn-text" (click)="toggle()">
          {{ (c["active"] ? "cl.deactivate" : "cl.reactivate") | t }}
        </button>
      </div>

      <section>
        <h3>
          {{ "nav.mesa" | t }} <small>{{ obligations.length }}</small>
        </h3>
        @for (o of obligations; track o["id"]) {
          <div class="line">
            <span
              >{{ o["name"]
              }}<small
                >{{ o["competence"] }} · {{ date(o["dueDate"]) }}</small
              ></span
            >
            <app-status [state]="o['state']" />
            @if (isOpen(o)) {
              <button
                type="button"
                class="btn btn-ghost sm"
                (click)="deliver(o)"
              >
                {{ "ob.deliver" | t }}
              </button>
            }
          </div>
        } @empty {
          <p class="muted">{{ "drawer.noObligations" | t }}</p>
        }
      </section>

      <section>
        <h3>
          {{ "nav.tarefas" | t }} <small>{{ tasks.length }}</small>
        </h3>
        @for (t of tasks; track t["id"]) {
          <div class="line">
            <span
              >{{ t["title"] }}<small>{{ date(t["dueDate"]) }}</small></span
            ><app-status [state]="t['status']" />
          </div>
        } @empty {
          <p class="muted">{{ "drawer.noTasks" | t }}</p>
        }
      </section>

      <section>
        <h3>{{ "nav.honorarios" | t }}</h3>
        @if (contract) {
          <div class="line">
            <span
              >{{ money(contract["monthlyCents"]) }} / {{ "fee.month" | t
              }}<small
                >{{ "fee.dueDay" | t }} {{ contract["dueDay"] }}</small
              ></span
            >
            <button
              type="button"
              class="btn btn-ghost sm"
              (click)="editContract()"
            >
              {{ "common.edit" | t }}
            </button>
          </div>
          @for (f of charges; track f["id"]) {
            <div class="line">
              <span
                >{{ f["competence"]
                }}<small>{{ money(f["amountCents"]) }}</small></span
              ><app-status [state]="f['status']" />
            </div>
          }
        } @else {
          <p class="muted">{{ "drawer.noContract" | t }}</p>
          <button
            type="button"
            class="btn btn-ghost sm"
            (click)="editContract()"
          >
            {{ "fee.newContract" | t }}
          </button>
        }
      </section>

      <section>
        <h3>
          {{ "nav.documentos" | t }} <small>{{ documents.length }}</small>
        </h3>
        @for (d of documents; track d["id"]) {
          <div class="line">
            <span
              >{{ d["name"]
              }}<small
                >{{ "docCat." + d["category"] | t }} ·
                {{ d["competence"] || "—" }}</small
              ></span
            >
          </div>
        } @empty {
          <p class="muted">{{ "drawer.noDocs" | t }}</p>
        }
      </section>

      <section>
        <h3>{{ "nav.certidoes" | t }} / {{ "nav.certificados" | t }}</h3>
        @for (v of validities; track v["id"]) {
          <div class="line">
            <span
              >{{ kindKey(v) | t
              }}<small
                >{{ "common.validUntil" | t }} {{ date(v["expiresAt"]) }}</small
              ></span
            >
            <app-status [state]="v['state']" />
          </div>
        } @empty {
          <p class="muted">{{ "drawer.noValidity" | t }}</p>
        }
        <button type="button" class="btn btn-ghost sm" (click)="cert()">
          {{ "cert.new" | t }}
        </button>
      </section>
    </aside>
  `,
  styles: [
    `
      .back {
        position: fixed;
        inset: 0;
        z-index: 60;
        background: rgb(42 21 28 / 45%);
        animation: fade 160ms ease-out;
      }
      .drawer {
        position: fixed;
        z-index: 61;
        top: 0;
        right: 0;
        bottom: 0;
        width: min(460px, 100%);
        overflow-y: auto;
        padding: 20px;
        background: var(--ivory);
        border-left: 1px solid var(--hair);
        box-shadow: -18px 0 40px rgb(42 21 28 / 18%);
        animation: slide 240ms cubic-bezier(0.2, 0.8, 0.2, 1);
      }
      header {
        display: flex;
        align-items: center;
        gap: 12px;
      }
      header > div {
        flex: 1;
        min-width: 0;
      }
      h2 {
        margin: 0;
        font: 500 24px/1.15 var(--font-display);
      }
      .x {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: 6px;
        background: transparent;
        color: var(--muted);
      }
      .x:hover {
        background: var(--panel);
      }
      .actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        margin: 16px 0 6px;
      }
      section {
        padding: 14px 0;
        border-top: 1px solid var(--hair);
        margin-top: 10px;
      }
      h3 {
        margin: 0 0 6px;
        font: 600 12px/1.4 var(--font-ui);
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: var(--muted);
      }
      h3 small {
        font-weight: 600;
        color: var(--wine-700);
      }
      .line {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 6px 0;
      }
      .line > span {
        display: flex;
        flex-direction: column;
        min-width: 0;
        font-weight: 500;
      }
      .line small {
        color: var(--muted);
        font-size: 12px;
        font-weight: 400;
      }
      .sm {
        min-height: 30px;
        padding: 0 10px;
        font-size: 12.5px;
      }
      p {
        margin: 4px 0 8px;
      }
      @keyframes slide {
        from {
          transform: translateX(32px);
          opacity: 0;
        }
        to {
          transform: none;
          opacity: 1;
        }
      }
      @keyframes fade {
        from {
          opacity: 0;
        }
      }
    `,
  ],
})
export class ClientDrawer extends ViewBase {
  isOpen = isOpenObligation;
  get c(): Row {
    const open = this.s.clientDrawer ?? {};
    return this.s.clients.find((x) => x["id"] === open["id"]) ?? open;
  }
  get id() {
    return this.c["id"];
  }
  get doc() {
    return maskDocument(String(this.c["document"] ?? "")) || "—";
  }
  private mine = (rows: Row[]) => rows.filter((r) => r["clientId"] === this.id);
  get obligations() {
    return this.mine(this.s.obligations)
      .sort((a, b) => String(b["dueDate"]).localeCompare(String(a["dueDate"])))
      .slice(0, 6);
  }
  get tasks() {
    return this.mine(this.s.tasks)
      .filter((t) => t["status"] !== "cancelada")
      .slice(0, 5);
  }
  get documents() {
    return this.mine(this.s.documents).slice(0, 5);
  }
  get contract() {
    return this.mine(this.s.contracts)[0];
  }
  get charges() {
    return this.mine(this.s.feeCharges).slice(0, 3);
  }
  get validities() {
    return [...this.mine(this.s.certidoes), ...this.mine(this.s.certificates)];
  }
  kindKey = (v: Row) =>
    ("issuer" in v ? "certKind." : "ctdKind.") + String(v["kind"]);
  @HostListener("document:keydown.escape")
  close() {
    if (!this.s.modal && !this.s.confirm) this.s.clientDrawer = null;
  }
  edit() {
    openClient(this.s, this.c);
  }
  toggle() {
    toggleClient(this.s, this.c);
  }
  newOb() {
    newObligation(this.s);
  }
  deliver(o: Row) {
    deliverObligation(this.s, o);
  }
  editContract() {
    openContract(this.s, this.contract, String(this.id));
  }
  cert() {
    openCertificate(this.s, String(this.id));
  }
}
