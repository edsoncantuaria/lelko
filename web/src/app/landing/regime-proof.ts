import { Component, inject } from "@angular/core";
import {
  dueDateFor,
  REGIMES,
  templatesFor,
  type Regime,
} from "../../../../src/catalog";
import { dateText, shiftMonth, todayIso } from "../core/format";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import { Icon } from "../ui/icon";
import { Shuffle } from "../ui/shuffle";

/** Prova interativa: a mesma lógica do catálogo do servidor gera as obrigações por regime. */
@Component({
  selector: "app-regime-proof",
  standalone: true,
  imports: [Icon, Shuffle, TPipe],
  template: `
    <div class="proof">
      <div class="controls">
        <div class="seg" role="tablist" [attr.aria-label]="'cl.regime' | t">
          @for (r of regimes; track r) {
            <button
              type="button"
              role="tab"
              [attr.aria-selected]="r === regime"
              [attr.aria-pressed]="r === regime"
              (click)="pick(r)"
            >
              {{ "regime." + r | t }}
            </button>
          }
        </div>
        <div
          class="step"
          role="group"
          [attr.aria-label]="'common.competence' | t"
        >
          <button
            type="button"
            [attr.aria-label]="'common.prevMonth' | t"
            (click)="shift(-1)"
          >
            <app-icon name="left" [size]="16" />
          </button>
          <strong class="cap">{{ label }}</strong>
          <button
            type="button"
            [attr.aria-label]="'common.nextMonth' | t"
            (click)="shift(1)"
          >
            <app-icon name="right" [size]="16" />
          </button>
        </div>
      </div>

      <table class="demo">
        <thead>
          <tr>
            <th>{{ "ob.name" | t }}</th>
            <th class="num">{{ "ob.due" | t }}</th>
            <th>{{ "common.status" | t }}</th>
          </tr>
        </thead>
        <tbody>
          @for (o of rows; track o.code) {
            <tr [class.delivered]="done.has(key(o.code))">
              <td>{{ o.name }}</td>
              <td class="num">{{ date(o.due) }}</td>
              <td>
                @if (done.has(key(o.code))) {
                  <span class="stamp" aria-label="">{{
                    "land.stamp" | t
                  }}</span>
                } @else {
                  <button
                    type="button"
                    class="btn btn-ghost sm"
                    (click)="deliver(o.code)"
                  >
                    {{ "ob.deliver" | t }}
                  </button>
                }
              </td>
            </tr>
          }
        </tbody>
      </table>

      <p class="foot" aria-live="polite">
        <span
          ><strong><app-shuffle [text]="'' + deliveredCount" /></strong> /
          {{ rows.length }} {{ "land.proofCount" | t }}</span
        >
        <span class="muted">{{ "land.proofNote" | t }}</span>
      </p>
    </div>
  `,
  styles: [
    `
      .proof {
        background: var(--card);
        border: 1px solid var(--hair);
        border-radius: var(--radius-lg);
        box-shadow: var(--shadow-print);
        overflow: hidden;
      }
      .controls {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding: 12px 14px;
        background: var(--faint);
        border-bottom: 1px solid var(--hair);
      }
      .step {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .step strong {
        min-width: 150px;
        text-align: center;
        font: 600 13px var(--font-mono);
      }
      .cap::first-letter {
        text-transform: uppercase;
      }
      .step button {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        border: 1px solid var(--hair-strong);
        border-radius: var(--radius);
        background: var(--card);
        transition: border-color 140ms var(--ease-natural);
      }
      .step button:hover {
        border-color: var(--hair-hover);
      }
      .demo {
        width: 100%;
        border-collapse: collapse;
      }
      .demo th {
        text-align: left;
        padding: 9px 14px;
        font: 500 11px/1.4 var(--font-mono);
        letter-spacing: 0.07em;
        text-transform: uppercase;
        color: var(--muted);
        border-bottom: 1px solid var(--hair);
      }
      .demo td {
        padding: 9px 14px;
        border-bottom: 1px solid var(--hair);
        height: 50px;
      }
      .demo tr:last-child td {
        border-bottom: 0;
      }
      .demo .num {
        text-align: right;
        white-space: nowrap;
      }
      .delivered td:first-child {
        text-decoration: line-through;
        text-decoration-color: var(--ok);
        color: var(--muted);
      }
      .sm {
        min-height: 30px;
        padding: 0 12px;
        font-size: 12.5px;
      }
      .stamp {
        display: inline-block;
        padding: 3px 10px;
        border: 1.5px solid var(--accent);
        border-radius: 2px;
        background: var(--accent-soft);
        color: var(--accent-press);
        font: 700 11px/1.2 var(--font-mono);
        letter-spacing: 0.1em;
        text-transform: uppercase;
        transform: rotate(-3deg);
        animation: settle 220ms var(--ease-out) both;
      }
      .foot {
        display: flex;
        flex-wrap: wrap;
        justify-content: space-between;
        gap: 6px 16px;
        margin: 0;
        padding: 12px 14px;
        border-top: 1px solid var(--hair);
      }
      .foot strong {
        font-family: var(--font-mono);
        font-size: 22px;
        font-weight: 600;
        line-height: 1;
        letter-spacing: -0.03em;
      }
      @keyframes settle {
        from {
          transform: scale(1.06) rotate(-3deg);
          opacity: 0;
        }
        to {
          transform: scale(1) rotate(-3deg);
          opacity: 1;
        }
      }
      @media (max-width: 899px) {
        .seg {
          display: grid;
          grid-template-columns: 1fr 1fr;
          width: 100%;
        }
        .demo th:nth-child(2),
        .demo td:nth-child(2) {
          display: none;
        }
      }
    `,
  ],
})
export class RegimeProof {
  private s = inject(Store);
  regimes = REGIMES;
  regime: Regime = "simples";
  competence = todayIso().slice(0, 7);
  done = new Set<string>();

  get label() {
    return this.monthText;
  }
  get monthText() {
    const [y, m] = this.competence.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(
      this.s.lang === "pt" ? "pt-BR" : this.s.lang === "es" ? "es-ES" : "en-US",
      { month: "long", year: "numeric", timeZone: "UTC" },
    );
  }
  get rows() {
    return templatesFor(this.regime, this.competence).map((t) => ({
      code: t.code,
      name: t.name,
      due: dueDateFor(t, this.competence),
    }));
  }
  get deliveredCount() {
    return this.rows.filter((r) => this.done.has(this.key(r.code))).length;
  }
  key = (code: string) => `${this.regime}|${this.competence}|${code}`;
  date = (iso: string) => dateText(this.s.lang, iso);
  pick(r: Regime) {
    this.regime = r;
  }
  shift(n: number) {
    this.competence = shiftMonth(this.competence, n);
  }
  deliver(code: string) {
    this.done = new Set(this.done).add(this.key(code));
  }
}
