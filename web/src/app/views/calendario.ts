import { Component } from "@angular/core";
import { deliverObligation, newObligation } from "../actions/obligations";
import { completeTask } from "../actions/tasks";
import { dateText, monthName, todayIso } from "../core/format";
import { isOpenObligation } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Row, Task } from "../core/types";
import { Icon } from "../ui/icon";
import { Status } from "../ui/status";
import { ViewBase } from "./view-base";

interface Cell {
  iso: string;
  day: number;
  inMonth: boolean;
  obligations: Row[];
  tasks: Task[];
}

/** Vencimentos de obrigações e tarefas por dia, mês a mês. */
@Component({
  selector: "app-calendar",
  standalone: true,
  imports: [Icon, Status, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.calendario" | t }}</h1>
          <p class="sub">{{ "cal.sub" | t }}</p>
        </div>
        <div class="head-actions">
          <div
            class="seg"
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
            <button type="button" class="label" (click)="today()">
              {{ monthLabel }}
            </button>
            <button
              type="button"
              [attr.aria-label]="'common.nextMonth' | t"
              (click)="shift(1)"
            >
              <app-icon name="right" [size]="16" />
            </button>
          </div>
          <button type="button" class="btn btn-primary" (click)="create()">
            {{ "ob.new" | t }}
          </button>
        </div>
      </header>

      <div class="layout">
        <div class="grid panel" role="grid" [attr.aria-label]="monthLabel">
          @for (w of weekdays; track $index) {
            <span class="wd" role="columnheader">{{ w }}</span>
          }
          @for (c of cells; track c.iso) {
            <button
              type="button"
              role="gridcell"
              class="day"
              [class.out]="!c.inMonth"
              [class.today]="c.iso === todayIso"
              [class.sel]="c.iso === selected"
              [attr.aria-label]="label(c)"
              [attr.aria-pressed]="c.iso === selected"
              (click)="selected = c.iso"
            >
              <b>{{ c.day }}</b>
              @if (c.obligations.length || c.tasks.length) {
                <span class="marks">
                  @if (lateOf(c)) {
                    <i class="dot late"></i>
                  }
                  @if (openOf(c)) {
                    <i class="dot open"></i>
                  }
                  @if (c.obligations.length > lateOf(c) + openOf(c)) {
                    <i class="dot ok"></i>
                  }
                  @if (c.tasks.length) {
                    <i class="dot task"></i>
                  }
                  <span class="n">{{
                    c.obligations.length + c.tasks.length
                  }}</span>
                </span>
              }
            </button>
          }
        </div>

        <aside class="agenda panel" aria-live="polite">
          <h2>{{ dayTitle }}</h2>
          @if (
            !selectedCell ||
            (!selectedCell.obligations.length && !selectedCell.tasks.length)
          ) {
            <p class="muted">{{ "cal.nothing" | t }}</p>
          } @else {
            <ul>
              @for (o of selectedCell.obligations; track o["id"]) {
                <li>
                  <div>
                    <button
                      type="button"
                      class="link-btn"
                      (click)="openClient(o)"
                    >
                      {{ o["clientName"] }}
                    </button>
                    <span class="cell-sub">{{ o["name"] }}</span>
                  </div>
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
                </li>
              }
              @for (t of selectedCell.tasks; track t["id"]) {
                <li>
                  <div>
                    <span class="task-title">{{ t["title"] }}</span>
                    <span class="cell-sub"
                      >{{ "common.task" | t
                      }}{{
                        t["clientName"] ? " · " + t["clientName"] : ""
                      }}</span
                    >
                  </div>
                  <app-status [state]="t['status']" />
                  @if (
                    t["status"] === "aberta" || t["status"] === "em_andamento"
                  ) {
                    <button
                      type="button"
                      class="btn btn-ghost sm"
                      (click)="complete(t)"
                    >
                      {{ "tk.complete" | t }}
                    </button>
                  }
                </li>
              }
            </ul>
          }
        </aside>
      </div>
    </section>
  `,
  styles: [
    `
      .layout {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 340px;
        gap: 16px;
        align-items: start;
      }
      .grid {
        display: grid;
        grid-template-columns: repeat(7, 1fr);
        overflow: hidden;
      }
      .wd {
        padding: 10px 6px;
        background: var(--faint);
        border-bottom: 1px solid var(--hair);
        font: 500 10.5px/1.4 var(--font-mono);
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--muted);
        text-align: center;
      }
      .day {
        min-height: 82px;
        padding: 6px 8px;
        border: 0;
        border-right: 1px solid var(--hair);
        border-bottom: 1px solid var(--hair);
        background: var(--card);
        text-align: left;
        transition: background 140ms var(--ease-natural);
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .day:nth-child(7n + 7) {
        border-right: 0;
      }
      .day:hover {
        background: var(--accent-soft);
      }
      .day.out {
        background: var(--faint);
        color: var(--muted);
      }
      .day.today b {
        display: inline-grid;
        place-items: center;
        width: 24px;
        height: 24px;
        border-radius: 50%;
        background: var(--accent);
        color: var(--on-accent);
      }
      .day.sel {
        box-shadow: inset 0 0 0 2px var(--accent);
      }
      .marks {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        display: inline-block;
      }
      .dot.late {
        background: var(--late);
      }
      .dot.open {
        background: #c98a06;
      }
      .dot.ok {
        background: var(--ok);
      }
      .dot.task {
        background: transparent;
        border: 2px solid var(--ink);
        width: 9px;
        height: 9px;
        border-radius: 2px;
      }
      .n {
        margin-left: auto;
        font-size: 11.5px;
        color: var(--muted);
        font-weight: 600;
      }
      .agenda {
        padding: 14px 16px;
        position: sticky;
        top: 16px;
      }
      .agenda h2 {
        font-size: 17px;
        font-weight: 600;
        line-height: 1.3;
        letter-spacing: -0.02em;
        margin-bottom: 8px;
      }
      ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      li {
        display: grid;
        grid-template-columns: 1fr auto;
        gap: 4px 10px;
        align-items: center;
        padding: 10px 0;
        border-top: 1px solid var(--hair);
      }
      li > div {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }
      li .btn {
        grid-column: 1 / -1;
        justify-self: start;
      }
      .sm {
        min-height: 30px;
        padding: 0 10px;
        font-size: 12.5px;
      }
      .cell-sub {
        font-size: 12px;
        color: var(--muted);
      }
      .task-title {
        font-weight: 600;
      }
      .seg .label {
        min-width: 150px;
        white-space: nowrap;
        text-transform: capitalize;
      }
      @media (max-width: 899px) {
        .layout {
          grid-template-columns: 1fr;
        }
        .agenda {
          position: static;
        }
        .day {
          min-height: 54px;
          padding: 4px;
        }
        .n {
          display: none;
        }
        .seg .label {
          min-width: 120px;
        }
      }
    `,
  ],
})
export class CalendarView extends ViewBase {
  todayIso = todayIso();
  selected = todayIso();
  isOpen = isOpenObligation;
  get month() {
    return this.s.competence;
  }

  get weekdays() {
    return [0, 1, 2, 3, 4, 5, 6].map((i) =>
      new Date(Date.UTC(2026, 0, 4 + i)).toLocaleDateString(
        this.s.lang === "pt"
          ? "pt-BR"
          : this.s.lang === "es"
            ? "es-ES"
            : "en-US",
        { weekday: "short", timeZone: "UTC" },
      ),
    );
  }
  get monthLabel() {
    const [y, m] = this.month.split("-").map(Number);
    return `${monthName(this.s.lang, m, "long")} ${y}`;
  }
  get cells(): Cell[] {
    const [y, m] = this.month.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const start = new Date(first);
    start.setUTCDate(1 - first.getUTCDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const iso = d.toISOString().slice(0, 10);
      return {
        iso,
        day: d.getUTCDate(),
        inMonth: d.getUTCMonth() === m - 1,
        obligations: this.s.obligations.filter(
          (o) => o["dueDate"] === iso && o["state"] !== "cancelada",
        ),
        tasks: this.s.tasks.filter(
          (t) => t["dueDate"] === iso && t["status"] !== "cancelada",
        ),
      };
    });
  }
  get selectedCell() {
    return this.cells.find((c) => c.iso === this.selected) ?? null;
  }
  get dayTitle() {
    return dateText(this.s.lang, this.selected);
  }
  lateOf = (c: Cell) =>
    c.obligations.filter((o) => o["state"] === "atrasada").length;
  openOf = (c: Cell) =>
    c.obligations.filter((o) =>
      ["pendente", "em_andamento"].includes(String(o["state"])),
    ).length;
  label(c: Cell) {
    return `${dateText(this.s.lang, c.iso)}: ${this.text("cal.items", { n: c.obligations.length + c.tasks.length })}`;
  }
  shift(delta: number) {
    this.s.shiftCompetence(delta);
    if (this.selected.slice(0, 7) !== this.s.competence)
      this.selected = `${this.s.competence}-01`;
  }
  today() {
    this.s.competence = todayIso().slice(0, 7);
    this.selected = todayIso();
  }
  create() {
    newObligation(this.s);
  }
  deliver(o: Row) {
    deliverObligation(this.s, o);
  }
  complete(t: Task) {
    void completeTask(this.s, t);
  }
}
