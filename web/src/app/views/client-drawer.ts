import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { openCertificate, openClient, toggleClient } from "../actions/clients";
import { openContract } from "../actions/fees";
import {
  downloadAttachment,
  openCertidao,
  openDocument,
} from "../actions/files";
import { deliverObligation, newObligation } from "../actions/obligations";
import { completeTask, openTask } from "../actions/tasks";
import { tabKeydown } from "../core/a11y";
import {
  maskDocument,
  maskPhone,
  phoneDigits,
  telHref,
  whatsappHref,
} from "../core/format";
import { lockScroll, unlockScroll } from "../core/scroll-lock";
import { isOpenObligation } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { Status } from "../ui/status";
import { ViewBase } from "./view-base";

type Tab = "obligations" | "tasks" | "fees" | "documents" | "validity";

/** Ficha do cliente em gaveta: abas com histórico completo, contato e ações no topo. */
@Component({
  selector: "app-client-drawer",
  standalone: true,
  imports: [Avatar, Icon, Status, TPipe],
  template: `
    <div class="back" (click)="close()"></div>
    <aside
      #drawer
      class="drawer"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-title"
      tabindex="-1"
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
        <button type="button" class="btn btn-text" (click)="toggle()">
          {{ (c["active"] ? "cl.deactivate" : "cl.reactivate") | t }}
        </button>
      </div>

      @if (c["email"] || hasPhone) {
        <div class="contact" [attr.aria-label]="'drawer.contact' | t">
          @if (c["email"]) {
            <a [href]="'mailto:' + c['email']" class="contact-link">
              <app-icon name="mail" [size]="14" />{{ "drawer.email" | t }}
            </a>
          }
          @if (hasPhone) {
            <a [href]="telLink" class="contact-link">
              {{ "drawer.call" | t }} · {{ phoneText }}
            </a>
            <a
              [href]="waLink"
              target="_blank"
              rel="noopener"
              class="contact-link"
            >
              {{ "drawer.whatsapp" | t }}
            </a>
          }
        </div>
      }

      @if (c["notes"]) {
        <p class="notes">{{ c["notes"] }}</p>
      }

      <div class="tabs" role="tablist" [attr.aria-label]="'drawer.tabs' | t">
        @for (k of tabs; track k) {
          <button
            type="button"
            role="tab"
            [attr.id]="'drawer-tab-' + k"
            [attr.aria-selected]="tab === k"
            [attr.aria-controls]="'drawer-panel-' + k"
            [attr.tabindex]="tab === k ? 0 : -1"
            (click)="tab = k"
            (keydown)="onTabKey($event)"
          >
            {{ tabLabel(k) | t }}
            <span class="count">{{ tabCount(k) }}</span>
          </button>
        }
      </div>

      <section
        id="drawer-panel-obligations"
        role="tabpanel"
        aria-labelledby="drawer-tab-obligations"
        [hidden]="tab !== 'obligations'"
      >
        <div class="tab-panel-head">
          <h3>
            {{ "drawer.tabObligations" | t }}
            <small>{{ obligations.length }}</small>
          </h3>
          <button type="button" class="btn btn-ghost sm" (click)="newOb()">
            <app-icon name="plus" [size]="14" />{{ "ob.new" | t }}
          </button>
        </div>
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

      <section
        id="drawer-panel-tasks"
        role="tabpanel"
        aria-labelledby="drawer-tab-tasks"
        [hidden]="tab !== 'tasks'"
      >
        <div class="tab-panel-head">
          <h3>
            {{ "drawer.tabTasks" | t }} <small>{{ tasks.length }}</small>
          </h3>
          <button type="button" class="btn btn-ghost sm" (click)="newTask()">
            <app-icon name="plus" [size]="14" />{{ "tk.new" | t }}
          </button>
        </div>
        @for (t of tasks; track t["id"]) {
          <div class="line">
            <span
              >{{ t["title"] }}<small>{{ date(t["dueDate"]) }}</small></span
            >
            <app-status [state]="t['status']" />
            @if (t["status"] === "aberta" || t["status"] === "em_andamento") {
              <button
                type="button"
                class="btn btn-ghost sm"
                (click)="complete(t)"
              >
                {{ "tk.complete" | t }}
              </button>
            }
          </div>
        } @empty {
          <p class="muted">{{ "drawer.noTasks" | t }}</p>
        }
      </section>

      <section
        id="drawer-panel-fees"
        role="tabpanel"
        aria-labelledby="drawer-tab-fees"
        [hidden]="tab !== 'fees'"
      >
        <div class="tab-panel-head">
          <h3>{{ "drawer.tabFees" | t }}</h3>
          <button
            type="button"
            class="btn btn-ghost sm"
            (click)="editContract()"
          >
            <app-icon name="plus" [size]="14" />{{
              (contract ? "common.edit" : "fee.newContract") | t
            }}
          </button>
        </div>
        @if (contract) {
          <div class="line">
            <span
              >{{ money(contract["monthlyCents"]) }} / {{ "fee.month" | t
              }}<small
                >{{ "fee.dueDay" | t }} {{ contract["dueDay"] }} ·
                {{ contract["readjustPercent"] }}%</small
              ></span
            >
          </div>
          @for (f of charges; track f["id"]) {
            <div class="line">
              <span
                >{{ f["competence"]
                }}<small
                  >{{ money(f["amountCents"]) }} ·
                  {{ money(f["paidCents"]) }}</small
                ></span
              ><app-status [state]="f['status']" />
            </div>
          } @empty {
            <p class="muted">
              {{ "fee.noCharges" | t: { month: s.competenceText } }}
            </p>
          }
        } @else {
          <p class="muted">{{ "drawer.noContract" | t }}</p>
        }
      </section>

      <section
        id="drawer-panel-documents"
        role="tabpanel"
        aria-labelledby="drawer-tab-documents"
        [hidden]="tab !== 'documents'"
      >
        <div class="tab-panel-head">
          <h3>
            {{ "drawer.tabDocuments" | t }}
            <small>{{ documents.length }}</small>
          </h3>
          <button type="button" class="btn btn-ghost sm" (click)="newDoc()">
            <app-icon name="plus" [size]="14" />{{ "doc.new" | t }}
          </button>
        </div>
        @for (d of documents; track d["id"]) {
          <div class="line">
            <span
              >{{ d["name"]
              }}<small
                >{{ "docCat." + d["category"] | t }} ·
                {{ d["competence"] || "—" }}</small
              ></span
            >
            <button
              type="button"
              class="btn btn-text sm"
              (click)="downloadDoc(d)"
            >
              {{ "common.download" | t }}
            </button>
          </div>
        } @empty {
          <p class="muted">{{ "drawer.noDocs" | t }}</p>
        }
      </section>

      <section
        id="drawer-panel-validity"
        role="tabpanel"
        aria-labelledby="drawer-tab-validity"
        [hidden]="tab !== 'validity'"
      >
        <div class="tab-panel-head">
          <h3>{{ "drawer.tabValidity" | t }}</h3>
          <div class="actions-row">
            <button type="button" class="btn btn-ghost sm" (click)="newCtd()">
              <app-icon name="plus" [size]="14" />{{ "ctd.new" | t }}
            </button>
            <button type="button" class="btn btn-ghost sm" (click)="cert()">
              <app-icon name="plus" [size]="14" />{{ "cert.new" | t }}
            </button>
          </div>
        </div>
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
      </section>
    </aside>
  `,
  styles: [
    `
      .back {
        position: fixed;
        inset: 0;
        z-index: 60;
        background: var(--scrim);
        animation: fade 200ms ease;
      }
      .drawer {
        position: fixed;
        z-index: 61;
        top: 0;
        right: 0;
        bottom: 0;
        width: min(520px, 100%);
        overflow-y: auto;
        scrollbar-gutter: stable;
        padding: 22px;
        background: var(--card);
        border-left: 1px solid var(--hair);
        box-shadow: -18px 0 40px -12px rgb(17 17 16 / 0.22);
        animation: slide 240ms var(--ease-drawer);
      }
      .drawer:focus {
        outline: none;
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
        font-size: 20px;
        font-weight: 600;
        line-height: 1.25;
        letter-spacing: -0.025em;
      }
      .x {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 0;
        border-radius: var(--radius);
        background: transparent;
        color: var(--muted);
        transition:
          background 140ms var(--ease-natural),
          color 140ms var(--ease-natural);
      }
      .x:hover {
        background: var(--subtle);
      }
      .actions {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8px;
        margin: 16px 0 6px;
      }
      .contact {
        display: flex;
        flex-wrap: wrap;
        gap: 6px 14px;
        margin: 8px 0 4px;
        font-size: 12.5px;
      }
      .contact-link {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        color: var(--accent-hover);
        text-decoration: none;
        font-weight: 600;
      }
      .contact-link:hover {
        text-decoration: underline;
      }
      .notes {
        margin: 8px 0 0;
        color: var(--muted);
        font-size: 13px;
        white-space: pre-wrap;
      }
      .tabs {
        margin-top: 14px;
        gap: 0;
      }
      .tabs button[role="tab"] {
        font-size: 12.5px;
        padding: 0 6px;
      }
      .tabs .count {
        margin-left: 4px;
      }
      section {
        padding: 8px 0 14px;
      }
      .tab-panel-head {
        margin-bottom: 6px;
      }
      h3 {
        margin: 0;
        font: 500 11px/1.4 var(--font-mono);
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--muted);
      }
      h3 small {
        font-weight: 600;
        color: var(--accent-hover);
      }
      .line {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 6px 0;
        border-top: 1px solid var(--hair);
      }
      .line > span {
        flex: 1;
        display: flex;
        flex-direction: column;
        min-width: 0;
        font-weight: 500;
      }
      .line small {
        font-family: var(--font-mono);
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
export class ClientDrawer extends ViewBase implements OnInit, OnDestroy {
  @ViewChild("drawer") drawer?: ElementRef<HTMLElement>;
  tab: Tab = "obligations";
  tabs: Tab[] = ["obligations", "tasks", "fees", "documents", "validity"];
  isOpen = isOpenObligation;
  private previousFocus: HTMLElement | null = null;
  private locked = false;

  ngOnInit() {
    const active = document.activeElement;
    this.previousFocus = active instanceof HTMLElement ? active : null;
    lockScroll();
    this.locked = true;
    setTimeout(() => this.drawer?.nativeElement.focus());
  }
  ngOnDestroy() {
    if (this.locked) {
      unlockScroll();
      this.locked = false;
    }
    const back = this.previousFocus;
    if (back?.isConnected) setTimeout(() => back.focus());
  }
  onTabKey(e: KeyboardEvent) {
    tabKeydown(e, this.tabs, this.tab, (k) => (this.tab = k as Tab));
  }
  tabLabel(k: Tab) {
    return k === "obligations"
      ? "drawer.tabObligations"
      : k === "tasks"
        ? "drawer.tabTasks"
        : k === "fees"
          ? "drawer.tabFees"
          : k === "documents"
            ? "drawer.tabDocuments"
            : "drawer.tabValidity";
  }
  tabCount(k: Tab) {
    if (k === "obligations") return this.obligations.length;
    if (k === "tasks") return this.tasks.length;
    if (k === "fees") return this.charges.length;
    if (k === "documents") return this.documents.length;
    return this.validities.length;
  }

  get c(): Row {
    const open = this.s.clientDrawer ?? {};
    return this.s.clients.find((x) => x["id"] === open["id"]) ?? open;
  }
  get id() {
    return String(this.c["id"] ?? "");
  }
  get doc() {
    return maskDocument(String(this.c["document"] ?? "")) || "—";
  }
  get hasPhone() {
    const d = phoneDigits(this.c["phone"]);
    return d.length === 10 || d.length === 11;
  }
  get phoneText() {
    return maskPhone(this.c["phone"]);
  }
  get telLink() {
    return telHref(this.c["phone"]);
  }
  get waLink() {
    return whatsappHref(this.c["phone"]);
  }
  private mine = (rows: Row[]) => rows.filter((r) => r["clientId"] === this.id);
  get obligations() {
    return this.mine(this.s.obligations).sort((a, b) =>
      String(b["dueDate"]).localeCompare(String(a["dueDate"])),
    );
  }
  get tasks() {
    return this.mine(this.s.tasks).sort((a, b) =>
      String(a["dueDate"]).localeCompare(String(b["dueDate"])),
    );
  }
  get documents() {
    return this.mine(this.s.documents);
  }
  get contract() {
    return this.mine(this.s.contracts)[0];
  }
  get charges() {
    return this.mine(this.s.feeCharges);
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
  @HostListener("document:keydown", ["$event"])
  trap(e: KeyboardEvent) {
    if (e.key !== "Tab" || this.s.modal || this.s.confirm) return;
    const root = this.drawer?.nativeElement;
    if (!root) return;
    const nodes = [
      ...root.querySelectorAll<HTMLElement>(
        "button:not([disabled]), input:not([hidden]):not([disabled]), a[href], textarea, [tabindex]:not([tabindex='-1'])",
      ),
    ].filter((n) => n.getClientRects().length > 0);
    if (!nodes.length) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (!root.contains(document.activeElement)) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
  edit() {
    openClient(this.s, this.c);
  }
  toggle() {
    toggleClient(this.s, this.c);
  }
  newOb() {
    newObligation(this.s, this.id);
  }
  newTask() {
    openTask(this.s, undefined, this.id);
  }
  newDoc() {
    openDocument(this.s, this.id);
  }
  newCtd() {
    openCertidao(this.s, this.id);
  }
  deliver(o: Row) {
    deliverObligation(this.s, o);
  }
  complete(t: Row) {
    void completeTask(this.s, t as never);
  }
  downloadDoc(d: Row) {
    void downloadAttachment(this.s, "documents", d);
  }
  editContract() {
    openContract(this.s, this.contract, this.id);
  }
  cert() {
    openCertificate(this.s, this.id);
  }
}
