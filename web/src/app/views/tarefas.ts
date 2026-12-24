import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  cancelTask,
  completeTask,
  deleteTask,
  openTask,
  reopenTask,
  rescheduleTask,
  toggleItem,
} from "../actions/tasks";
import { openClient as openClientModal } from "../actions/clients";
import { clientOptions, matches } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Option, Task } from "../core/types";
import { Combobox } from "../ui/combobox";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { Status } from "../ui/status";
import { ViewBase } from "./view-base";

type Filter = "open" | "done" | "canceled" | "all";

@Component({
  selector: "app-tarefas",
  standalone: true,
  imports: [FormsModule, Combobox, Icon, Menu, Status, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.tarefas" | t }}</h1>
          <p class="sub">{{ "tk.sub" | t }}</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="create()">
          <app-icon name="plus" [size]="16" />{{ "tk.new" | t }}
        </button>
      </header>
      <div class="toolbar">
        <input
          class="input grow"
          type="search"
          [attr.aria-label]="'common.search' | t"
          [placeholder]="'tk.searchPh' | t"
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
            [attr.aria-pressed]="allCompetences === false"
            (click)="allCompetences = false"
          >
            {{ s.competenceText }}
          </button>
          <button
            type="button"
            [attr.aria-pressed]="allCompetences"
            (click)="allCompetences = true"
          >
            {{ "fee.allCompetences" | t }}
          </button>
        </div>
        <div class="seg" role="group" [attr.aria-label]="'common.filter' | t">
          @for (f of filters; track f) {
            <button
              type="button"
              [attr.aria-pressed]="filter === f"
              (click)="filter = f"
            >
              {{ "tk.f." + f | t }}
            </button>
          }
        </div>
      </div>
      @if (!s.tasks.length) {
        <div class="empty">
          <h2>{{ "tk.empty" | t }}</h2>
          <p>{{ "tk.emptyBody" | t }}</p>
          <button type="button" class="btn btn-primary" (click)="create()">
            {{ "tk.new" | t }}
          </button>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ "tk.title" | t }}</th>
                <th class="hide-sm">{{ "common.client" | t }}</th>
                <th>{{ "tk.due" | t }}</th>
                <th>{{ "common.status" | t }}</th>
                <th class="hide-sm">{{ "common.responsible" | t }}</th>
                <th>
                  <span class="sr-only">{{ "common.actions" | t }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (t of rows; track t["id"]) {
                <tr
                  [class.struck]="
                    t['status'] === 'concluida' || t['status'] === 'cancelada'
                  "
                >
                  <td>
                    <div class="cell-main">
                      <button
                        type="button"
                        class="check"
                        [attr.aria-label]="
                          (t['status'] === 'concluida'
                            ? 'tk.reopen'
                            : 'tk.complete'
                          ) | t
                        "
                        [disabled]="
                          t['status'] === 'cancelada' ||
                          s.isBusy('task.complete:' + t['id']) ||
                          s.isBusy('task.reopen:' + t['id'])
                        "
                        (click)="toggle(t)"
                      >
                        <app-icon
                          [name]="
                            t['status'] === 'concluida'
                              ? 'check-circle'
                              : 'circle'
                          "
                          [size]="20"
                        />
                      </button>
                      <span class="title">
                        @if (t.checklist.length) {
                          <button
                            type="button"
                            class="link-btn"
                            [attr.aria-expanded]="open === t['id']"
                            (click)="
                              open = open === t['id'] ? '' : '' + t['id']
                            "
                          >
                            {{ t["title"] }}
                          </button>
                          <span class="cell-sub"
                            >{{ done(t) }}/{{ t.checklist.length }}
                            {{ "tk.checklist" | t }}</span
                          >
                        } @else {
                          <strong>{{ t["title"] }}</strong>
                        }
                      </span>
                    </div>
                    @if (open === t["id"]) {
                      <ul class="items">
                        @for (it of t.checklist; track $index) {
                          <li>
                            <button
                              type="button"
                              class="check small"
                              [attr.aria-pressed]="it.done"
                              (click)="item(t, $index)"
                            >
                              <app-icon
                                [name]="it.done ? 'check-circle' : 'circle'"
                                [size]="16"
                              />
                            </button>
                            <span [class.done]="it.done">{{ it.label }}</span>
                          </li>
                        }
                      </ul>
                    }
                  </td>
                  <td class="hide-sm">
                    @if (t["clientId"]) {
                      <button
                        type="button"
                        class="link-btn"
                        (click)="openClient(t)"
                      >
                        {{ t["clientName"] }}
                      </button>
                    } @else {
                      <span class="muted">—</span>
                    }
                  </td>
                  <td class="num">{{ date(t["dueDate"]) }}</td>
                  <td>
                    <app-status
                      [state]="
                        t['late'] &&
                        t['status'] !== 'concluida' &&
                        t['status'] !== 'cancelada'
                          ? 'atrasada'
                          : t['status']
                      "
                    />
                  </td>
                  <td class="hide-sm muted">
                    {{ t["responsibleName"] || "—" }}
                  </td>
                  <td class="actions">
                    <app-menu
                      [label]="'common.moreActions' | t"
                      [items]="menu(t)"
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
      .check {
        display: grid;
        place-items: center;
        border: 0;
        background: transparent;
        padding: 2px;
        color: var(--wine-700);
        border-radius: 50%;
      }
      .check:hover:not(:disabled) {
        color: var(--copper-ink);
      }
      .check.small {
        padding: 0;
      }
      .title {
        display: flex;
        flex-direction: column;
      }
      tr.struck .title {
        text-decoration: line-through;
        color: var(--muted);
      }
      .items {
        list-style: none;
        margin: 8px 0 2px 32px;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .items li {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .items .done {
        text-decoration: line-through;
        color: var(--muted);
      }
    `,
  ],
})
export class TarefasView extends ViewBase {
  q = "";
  open = "";
  clientId = "";
  allCompetences = false;
  filter: Filter = "open";
  filters: Filter[] = ["open", "done", "canceled", "all"];
  get rows(): Task[] {
    const by: Record<Filter, (t: Task) => boolean> = {
      open: (t) => ["aberta", "em_andamento"].includes(String(t["status"])),
      done: (t) => t["status"] === "concluida",
      canceled: (t) => t["status"] === "cancelada",
      all: () => true,
    };
    return this.s.tasks
      .filter(by[this.filter])
      .filter(
        (t) => this.allCompetences || t["competence"] === this.s.competence,
      )
      .filter((t) => !this.clientId || t["clientId"] === this.clientId)
      .filter((t) => matches(this.q, t["title"], t["clientName"]))
      .sort((a, b) => String(a["dueDate"]).localeCompare(String(b["dueDate"])));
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
  done = (t: Task) => t.checklist.filter((i) => i.done).length;
  create() {
    openTask(this.s);
  }
  toggle(t: Task) {
    void (t["status"] === "concluida"
      ? reopenTask(this.s, t)
      : completeTask(this.s, t));
  }
  item(t: Task, i: number) {
    void toggleItem(this.s, t, i);
  }
  menu(t: Task): MenuItem[] {
    const live = ["aberta", "em_andamento"].includes(String(t["status"]));
    return [
      {
        label: this.text("tk.complete"),
        icon: "check",
        hidden: !live,
        run: () => void completeTask(this.s, t),
      },
      {
        label: this.text("ob.reschedule"),
        icon: "calendar",
        hidden: !live,
        run: () => rescheduleTask(this.s, t),
      },
      {
        label: this.text("common.edit"),
        icon: "edit",
        run: () => openTask(this.s, t),
      },
      {
        label: this.text("tk.reopen"),
        icon: "undo",
        hidden: live,
        run: () => void reopenTask(this.s, t),
      },
      {
        label: this.text("tk.cancel"),
        icon: "ban",
        hidden: !live,
        danger: true,
        run: () => cancelTask(this.s, t),
      },
      {
        label: this.text("common.delete"),
        icon: "trash",
        danger: true,
        run: () => deleteTask(this.s, t),
      },
    ];
  }
}
