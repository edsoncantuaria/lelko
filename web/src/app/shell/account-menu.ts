import { Component, Input, inject } from "@angular/core";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import { Avatar } from "../ui/avatar";
import { Icon } from "../ui/icon";
import { MENU_STYLES, Menu, type MenuItem } from "../ui/menu";

/** Menu da conta: identidade, alerta de limite, plano e saída. */
@Component({
  selector: "app-account-menu",
  standalone: true,
  imports: [Avatar, Icon, TPipe],
  template: `
    <button
      #btn
      type="button"
      class="firm"
      [class.compact]="compact"
      [class.on]="s.view === 'conta'"
      aria-haspopup="menu"
      [attr.aria-expanded]="open"
      [attr.aria-label]="
        compact
          ? ('nav.conta' | t) +
            (s.planAlert ? ': ' + ('acc.limitReached' | t) : '')
          : null
      "
      (click)="toggle($event)"
    >
      <app-avatar
        [src]="s.me?.['firmLogo']"
        [name]="s.me?.['firmName']"
        [size]="30"
      />
      @if (!compact) {
        <span class="who">
          <strong>{{ s.me?.["firmName"] }}</strong>
          <small>{{ s.me?.["name"] }}</small>
        </span>
      }
      @if (s.planAlert) {
        <span class="dot" aria-hidden="true"></span>
        <span class="sr-only">{{ "acc.limitReached" | t }}</span>
      }
    </button>
    @if (open) {
      <div #pop class="popover" (keydown)="onKey($event)">
        <div class="head">
          <strong>{{ s.me?.["name"] }}</strong>
          <small>{{ s.me?.["email"] }}</small>
          <small>{{ "role." + s.me?.["role"] | t }}</small>
          @if (s.planAlert) {
            <span class="alert">{{ "acc.limitReached" | t }}</span>
          }
        </div>
        <div role="menu" [attr.aria-label]="'nav.conta' | t">
          @for (item of entries; track item.icon) {
            <button
              type="button"
              role="menuitem"
              (click)="choose(item, $event)"
            >
              <app-icon [name]="item.icon!" [size]="15" />{{ item.label }}
            </button>
          }
        </div>
      </div>
    }
  `,
  styles: [
    MENU_STYLES,
    `
      :host {
        display: block;
        min-width: 0;
      }
      .firm {
        display: flex;
        align-items: center;
        gap: 10px;
        width: 100%;
        padding: 6px 8px;
        border: 0;
        border-radius: var(--radius);
        background: transparent;
        color: var(--ink);
        text-align: left;
        min-width: 0;
        position: relative;
        transition: background 140ms var(--ease-natural);
      }
      .firm.compact {
        padding: 3px;
      }
      .firm:hover {
        background: var(--subtle);
      }
      .firm.on {
        background: var(--accent-soft);
      }
      .who,
      .head {
        min-width: 0;
        display: flex;
        flex-direction: column;
      }
      .who strong,
      .who small {
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      strong {
        font-size: 13px;
        font-weight: 600;
      }
      small {
        font-size: 12px;
        color: var(--muted);
      }
      .dot {
        position: absolute;
        top: 3px;
        left: 32px;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: var(--late);
      }
      .compact .dot {
        left: auto;
        right: 0;
      }
      .head {
        gap: 2px;
        padding: 8px 12px;
        margin-bottom: 4px;
        border-bottom: 1px solid var(--hair);
        overflow-wrap: anywhere;
      }
      .alert {
        font-size: 12px;
        color: var(--late);
      }
      @media (min-width: 900px) {
        :host-context(.rail) .firm {
          padding: 6px 5px;
        }
        :host-context(.rail) .who {
          display: none;
        }
      }
    `,
  ],
})
export class AccountMenu extends Menu {
  s = inject(Store);
  @Input() compact = false;
  get entries(): MenuItem[] {
    return [
      {
        label: this.s.t("acc.planTab"),
        icon: "wallet",
        run: () => this.s.openPlan(),
      },
      {
        label: this.s.t("auth.logout"),
        icon: "logout",
        run: () => void this.s.logout(),
      },
    ];
  }
}
