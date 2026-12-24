import { Component, OnInit } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { createBillingCharge, openFirm, openUser } from "../actions/account";
import { tabKeydown } from "../core/a11y";
import { moneyInput, parseMoney } from "../core/format";
import { TPipe } from "../core/t.pipe";
import type { Option, Row } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Combobox } from "../ui/combobox";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { ViewBase } from "./view-base";

type Tab = "firm" | "team" | "plan";

/** Conta: escritório, equipe, plano e cobrança do plano. */
@Component({
  selector: "app-conta",
  standalone: true,
  imports: [FormsModule, Avatar, Combobox, Icon, Menu, TPipe],
  template: `
    <section class="page narrow">
      <header class="page-head">
        <div>
          <h1>{{ "nav.conta" | t }}</h1>
          <p class="sub">{{ "acc.sub" | t }}</p>
        </div>
      </header>

      <div class="tabs" role="tablist" [attr.aria-label]="'nav.conta' | t">
        @for (k of tabs; track k) {
          <button
            type="button"
            role="tab"
            [attr.id]="'acc-tab-' + k"
            [attr.aria-selected]="tab === k"
            [attr.aria-controls]="'acc-panel-' + k"
            [attr.tabindex]="tab === k ? 0 : -1"
            (click)="tab = k"
            (keydown)="onTabKey($event)"
          >
            {{ tabLabel(k) | t }}
          </button>
        }
      </div>

      <div
        id="acc-panel-firm"
        role="tabpanel"
        aria-labelledby="acc-tab-firm"
        [hidden]="tab !== 'firm'"
      >
        <div class="tab-panel-head">
          <h2>{{ "acc.firm" | t }}</h2>
          <div class="actions-row">
            <button type="button" class="btn btn-primary" (click)="editFirm()">
              <app-icon name="edit" [size]="15" />{{ "common.edit" | t }}
            </button>
          </div>
        </div>
        <div class="firm panel">
          <app-avatar
            [src]="s.firm['logo']"
            [name]="s.firm['name']"
            [size]="48"
          />
          <div>
            <strong>{{ s.firm["name"] }}</strong><span class="muted">{{
              s.firm["document"] || "—"
            }}</span>
          </div>
        </div>
      </div>

      <div
        id="acc-panel-team"
        role="tabpanel"
        aria-labelledby="acc-tab-team"
        [hidden]="tab !== 'team'"
      >
        <div class="tab-panel-head">
          <h2>{{ "acc.team" | t }}</h2>
          <div class="actions-row">
            <button type="button" class="btn btn-primary" (click)="addUser()">
              <app-icon name="plus" [size]="15" />{{ "acc.addUser" | t }}
            </button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ "common.name" | t }}</th>
                <th class="hide-sm">{{ "auth.email" | t }}</th>
                <th>{{ "acc.role" | t }}</th>
                <th>{{ "common.status" | t }}</th>
                <th>
                  <span class="sr-only">{{ "common.actions" | t }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (u of s.users; track u["id"]) {
                <tr>
                  <td>
                    <div class="cell-main">
                      <app-avatar
                        [src]="u['photo']"
                        [name]="u['name']"
                        [size]="28"
                        [round]="true"
                      /><strong>{{ u["name"] }}</strong>
                    </div>
                  </td>
                  <td class="hide-sm muted">{{ u["email"] }}</td>
                  <td>
                    <span class="chip">{{ "role." + u["role"] | t }}</span>
                  </td>
                  <td>
                    {{ (u["active"] ? "acc.active" : "acc.inactive") | t }}
                  </td>
                  <td class="actions">
                    <app-menu
                      [label]="'common.moreActions' | t"
                      [items]="userMenu(u)"
                    />
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      </div>

      <div
        id="acc-panel-plan"
        role="tabpanel"
        aria-labelledby="acc-tab-plan"
        [hidden]="tab !== 'plan'"
      >
        @if (s.billing; as b) {
          <div class="tab-panel-head">
            <h2>{{ "acc.planTab" | t }}</h2>
          </div>
          <p class="muted usage">
            {{ "acc.usage" | t: { c: b.usage.clients, u: b.usage.users } }}
          </p>
          <div class="plans">
            @for (p of b.plans; track p.key) {
              <div class="plan" [class.current]="p.key === b.plan">
                <h3>
                  {{ p.name }}
                  @if (p.key === b.plan) {
                    <span class="chip">{{ "acc.current" | t }}</span>
                  }
                </h3>
                <strong
                  >{{ money(p.priceCents)
                  }}<small>/{{ "fee.month" | t }}</small></strong
                >
                <span class="muted">{{
                  "acc.limits" | t: { c: p.maxClients, u: p.maxUsers }
                }}</span>
              </div>
            }
          </div>

          <form class="charge panel" (ngSubmit)="charge()" novalidate>
            <h3>{{ "acc.chargeTitle" | t }}</h3>
            <div class="row">
              <div class="f">
                <label for="bp">{{ "acc.plan" | t }}</label><app-combobox
                  inputId="bp"
                  [label]="'acc.plan' | t"
                  [options]="planOptions"
                  [value]="form.plan"
                  (valueChange)="pickPlan($event)"
                />
              </div>
              <div class="f">
                <label for="bv">{{ "acc.provider" | t }}</label><app-combobox
                  inputId="bv"
                  [label]="'acc.provider' | t"
                  [options]="providers"
                  [value]="form.provider"
                  (valueChange)="form.provider = $event"
                />
              </div>
              <div class="f">
                <label for="ba">{{ "fee.amount" | t }}</label><input
                  id="ba"
                  class="input num"
                  inputmode="decimal"
                  [(ngModel)]="form.amount"
                  name="amount"
                  (blur)="formatAmount()"
                />
              </div>
              <div class="f">
                <label for="bi">{{
                  "acc.installments" | t
                }}</label><app-combobox
                  inputId="bi"
                  [label]="'acc.installments' | t"
                  [options]="installments"
                  [value]="form.installments"
                  (valueChange)="form.installments = $event"
                />
              </div>
            </div>
            <div>
              <button
                type="submit"
                class="btn btn-primary"
                [disabled]="charging"
                [attr.aria-busy]="charging"
              >
                {{ "acc.createCharge" | t }}
              </button>
            </div>
          </form>

          @if (b.charges.length) {
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th>{{ "acc.provider" | t }}</th>
                    <th class="num">{{ "fee.amount" | t }}</th>
                    <th>{{ "common.status" | t }}</th>
                    <th class="hide-sm">{{ "acc.link" | t }}</th>
                  </tr>
                </thead>
                <tbody>
                  @for (c of b.charges; track c["id"]) {
                    <tr>
                      <td>{{ c["provider"] }}</td>
                      <td class="num">
                        {{ money(c["amountCents"]) }} · {{ c["installments"] }}x
                      </td>
                      <td>{{ c["status"] }}</td>
                      <td class="hide-sm">
                        @if (c["checkoutUrl"]) {
                          <a
                            [href]="c['checkoutUrl']"
                            target="_blank"
                            rel="noopener"
                            >{{ "acc.openCheckout" | t }}</a
                          >
                        } @else if (c["pixCode"]) {
                          <code>{{ c["pixCode"] }}</code>
                        }
                      </td>
                    </tr>
                  }
                </tbody>
              </table>
            </div>
          }
        }
      </div>
    </section>
  `,
  styles: [
    `
      .narrow {
        max-width: 980px;
      }
      .block {
        margin-top: 24px;
      }
      .block-head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 8px;
      }
      .block-head h2 {
        margin: 0;
        font-size: 18px;
        font-weight: 600;
        line-height: 1.3;
        letter-spacing: -0.02em;
      }
      .firm {
        display: flex;
        align-items: center;
        gap: 14px;
        padding: 14px 16px;
      }
      .firm div {
        display: flex;
        flex-direction: column;
      }
      .usage {
        margin: 0 0 10px;
      }
      .plans {
        display: grid;
        grid-template-columns: repeat(3, 1fr);
        gap: 12px;
        margin-bottom: 14px;
      }
      .plan {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding: 14px 16px;
        background: var(--card);
        border: 1px solid var(--hair);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-card);
      }
      .plan.current {
        border-color: var(--accent);
        box-shadow: inset 0 3px 0 var(--accent);
      }
      .plan h3 {
        margin: 0;
        font: 600 15px/1.3 var(--font-ui);
        display: flex;
        gap: 8px;
        align-items: center;
        min-height: 22px;
      }
      .plan strong {
        font-size: 24px;
        font-weight: 600;
        line-height: 1.2;
        letter-spacing: -0.03em;
      }
      .plan small {
        font: 400 13px var(--font-ui);
        color: var(--muted);
      }
      .charge {
        display: flex;
        flex-direction: column;
        gap: 12px;
        padding: 14px 16px;
        margin-bottom: 14px;
      }
      .charge h3 {
        margin: 0;
        font: 600 14px/1.3 var(--font-ui);
      }
      .row {
        display: grid;
        grid-template-columns: repeat(4, 1fr);
        gap: 12px;
      }
      .f {
        display: flex;
        flex-direction: column;
        gap: 5px;
        min-width: 0;
      }
      label {
        font-size: 12.5px;
        font-weight: 600;
      }
      code {
        font-size: 12px;
        word-break: break-all;
      }
      @media (max-width: 899px) {
        .plans,
        .row {
          grid-template-columns: 1fr;
        }
      }
    `,
  ],
})
export class ContaView extends ViewBase implements OnInit {
  tab: Tab = "plan";
  tabs: Tab[] = ["firm", "team", "plan"];
  form = { plan: "", provider: "pix", amount: "", installments: "1" };
  ngOnInit() {
    this.ensureDefaults();
  }
  onTabKey(e: KeyboardEvent) {
    tabKeydown(e, this.tabs, this.tab, (k) => (this.tab = k as Tab));
  }
  tabLabel(k: Tab) {
    return k === "firm"
      ? "acc.firm"
      : k === "team"
        ? "acc.team"
        : "acc.planTab";
  }
  get charging() {
    return this.s.isBusy("billing.charge");
  }
  private ensureDefaults() {
    if (!this.form.plan) {
      const key = this.s.billing?.plan || "essencial";
      this.pickPlan(key);
    }
  }
  get planOptions(): Option[] {
    return (this.s.billing?.plans ?? []).map((p) => ({
      value: p.key,
      label: p.name,
    }));
  }
  providers: Option[] = [
    { value: "pix", label: "Pix" },
    { value: "stripe", label: "Stripe" },
    { value: "mercadopago", label: "Mercado Pago" },
  ];
  installments: Option[] = Array.from({ length: 12 }, (_, i) => ({
    value: String(i + 1),
    label: `${i + 1}x`,
  }));
  pickPlan(key: string) {
    this.form.plan = key;
    const plan = this.s.billing?.plans.find((p) => p.key === key);
    if (plan) this.form.amount = moneyInput(plan.priceCents);
  }
  formatAmount() {
    if (this.form.amount)
      this.form.amount = moneyInput(parseMoney(this.form.amount));
  }
  charge() {
    this.ensureDefaults();
    void createBillingCharge(this.s, this.form);
  }
  editFirm() {
    openFirm(this.s);
  }
  addUser() {
    openUser(this.s);
  }
  userMenu(u: Row): MenuItem[] {
    return [
      {
        label: this.text("common.edit"),
        icon: "edit",
        run: () => openUser(this.s, u),
      },
    ];
  }
}
