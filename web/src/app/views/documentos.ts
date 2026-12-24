import { Component } from "@angular/core";
import { FormsModule } from "@angular/forms";
import {
  deleteDocument,
  downloadAttachment,
  editDocument,
  openDocument,
} from "../actions/files";
import { openClient as openClientModal } from "../actions/clients";
import { clientOptions, matches } from "../core/selectors";
import { TPipe } from "../core/t.pipe";
import type { Option } from "../core/types";
import { Avatar } from "../ui/avatar";
import { Combobox } from "../ui/combobox";
import { Icon } from "../ui/icon";
import { Menu, type MenuItem } from "../ui/menu";
import { ViewBase } from "./view-base";

const CATEGORIES = [
  "fiscal",
  "contabil",
  "folha",
  "societario",
  "certidao",
  "outros",
];

@Component({
  selector: "app-documentos",
  standalone: true,
  imports: [FormsModule, Avatar, Combobox, Icon, Menu, TPipe],
  template: `
    <section class="page">
      <header class="page-head">
        <div>
          <h1>{{ "nav.documentos" | t }}</h1>
          <p class="sub">{{ "doc.sub" | t }}</p>
        </div>
        <button type="button" class="btn btn-primary" (click)="create()">
          <app-icon name="upload" [size]="16" />{{ "doc.new" | t }}
        </button>
      </header>
      <div class="toolbar">
        <input
          class="input grow"
          type="search"
          [attr.aria-label]="'common.search' | t"
          [placeholder]="'doc.searchPh' | t"
          [(ngModel)]="q"
        />
        <app-combobox
          [label]="'doc.category' | t"
          [options]="categories"
          [value]="category"
          (valueChange)="category = $event"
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
            [attr.aria-pressed]="!allCompetences"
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
      </div>
      @if (!s.documents.length) {
        <div class="empty">
          <h2>{{ "doc.empty" | t }}</h2>
          <p>{{ "doc.emptyBody" | t }}</p>
          <button type="button" class="btn btn-primary" (click)="create()">
            {{ "doc.new" | t }}
          </button>
        </div>
      } @else {
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th>{{ "doc.name" | t }}</th>
                <th>{{ "common.client" | t }}</th>
                <th class="hide-sm">{{ "doc.category" | t }}</th>
                <th class="hide-sm">{{ "common.competence" | t }}</th>
                <th class="hide-sm num">{{ "doc.size" | t }}</th>
                <th>
                  <span class="sr-only">{{ "common.actions" | t }}</span>
                </th>
              </tr>
            </thead>
            <tbody>
              @for (d of rows; track d["id"]) {
                <tr>
                  <td>
                    <div class="cell-main">
                      <app-icon name="file" [size]="18" /><strong>{{
                        d["name"]
                      }}</strong>
                    </div>
                  </td>
                  <td>
                    <div class="cell-main">
                      <app-avatar
                        [src]="d['clientLogo']"
                        [name]="d['clientName']"
                        [size]="24"
                      />
                      <button
                        type="button"
                        class="link-btn"
                        (click)="openClient(d)"
                      >
                        {{ d["clientName"] }}
                      </button>
                    </div>
                  </td>
                  <td class="hide-sm">
                    <span class="chip">{{
                      "docCat." + d["category"] | t
                    }}</span>
                  </td>
                  <td class="hide-sm num">{{ d["competence"] || "—" }}</td>
                  <td class="hide-sm num">{{ size(d["dataSize"]) }}</td>
                  <td class="actions">
                    <button
                      type="button"
                      class="btn btn-text"
                      (click)="download(d)"
                    >
                      <app-icon name="download" [size]="15" />{{
                        "common.download" | t
                      }}
                    </button>
                    <app-menu
                      [label]="'common.moreActions' | t"
                      [items]="menu(d)"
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
})
export class DocumentosView extends ViewBase {
  q = "";
  category = "";
  clientId = "";
  allCompetences = false;
  get clients(): Option[] {
    return [
      { value: "", label: this.text("common.allClients") },
      ...clientOptions(this.s),
    ];
  }
  createClient() {
    openClientModal(this.s, undefined, (id) => (this.clientId = id));
  }
  get categories(): Option[] {
    return [
      { value: "", label: this.text("doc.allCategories") },
      ...CATEGORIES.map((c) => ({ value: c, label: this.text(`docCat.${c}`) })),
    ];
  }
  get rows() {
    return this.s.documents
      .filter((d) => !this.category || d["category"] === this.category)
      .filter((d) => !this.clientId || d["clientId"] === this.clientId)
      .filter(
        (d) =>
          this.allCompetences ||
          d["competence"] === this.s.competence ||
          !d["competence"],
      )
      .filter((d) => matches(this.q, d["name"], d["clientName"]));
  }
  size(bytes: unknown) {
    const n = Number(bytes ?? 0);
    return n > 1_048_576
      ? `${(n / 1_048_576).toFixed(1)} MB`
      : `${Math.max(1, Math.round(n / 1024))} KB`;
  }
  create() {
    openDocument(this.s);
  }
  download(d: Record<string, unknown>) {
    void downloadAttachment(this.s, "documents", d as never);
  }
  menu(d: Record<string, unknown>): MenuItem[] {
    return [
      {
        label: this.text("common.edit"),
        icon: "edit",
        run: () => editDocument(this.s, d as never),
      },
      {
        label: this.text("common.delete"),
        icon: "trash",
        danger: true,
        run: () => deleteDocument(this.s, d as never),
      },
    ];
  }
}
