import {
  Component,
  ElementRef,
  HostListener,
  ViewChild,
  inject,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Combobox } from "./combobox";
import { DatePicker } from "./datepicker";
import { FilePicker } from "./filepicker";
import { Icon } from "./icon";
import { maskDocument, moneyInput, parseMoney } from "../core/format";
import type { Field } from "../core/modal.types";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import type { ChecklistItem } from "../core/types";

/** Host único de modal de formulário, confirmação (alertdialog) e avisos (toast). */
@Component({
  selector: "app-dialogs",
  standalone: true,
  imports: [FormsModule, Combobox, DatePicker, FilePicker, Icon, TPipe],
  templateUrl: "./dialogs.html",
  styleUrl: "./dialogs.css",
})
export class Dialogs {
  s = inject(Store);
  @ViewChild("dialog") dialog?: ElementRef<HTMLElement>;
  errors: Record<string, string> = {};
  formError = "";
  busy = false;
  newItem = "";
  private shownFor: unknown = null;
  private returnFocus: HTMLElement | null = null;

  /** Foca o primeiro campo ao abrir e devolve o foco ao fechar. */
  ngDoCheck() {
    const current = this.s.modal ?? this.s.confirm;
    if (current === this.shownFor) return;
    if (current && !this.shownFor)
      this.returnFocus = document.activeElement as HTMLElement;
    if (!current) this.returnFocus?.focus();
    this.shownFor = current;
    this.errors = {};
    this.formError = "";
    this.busy = false;
    if (current)
      setTimeout(() => {
        const el = this.dialog?.nativeElement;
        (
          el?.querySelector<HTMLElement>(
            "input:not([hidden]), textarea, .combo-btn, .date-btn",
          ) ??
          el?.querySelector<HTMLElement>(
            "button.btn-primary, button.btn-danger",
          )
        )?.focus();
      });
  }

  get checklist(): ChecklistItem[] {
    try {
      return JSON.parse(
        this.s.modal?.values["checklist"] || "[]",
      ) as ChecklistItem[];
    } catch {
      return [];
    }
  }
  setChecklist(items: ChecklistItem[]) {
    if (this.s.modal) this.s.modal.values["checklist"] = JSON.stringify(items);
  }
  addItem() {
    const label = this.newItem.trim();
    if (!label) return;
    this.setChecklist([...this.checklist, { label, done: false }]);
    this.newItem = "";
  }
  toggleItem(i: number) {
    const items = this.checklist;
    items[i].done = !items[i].done;
    this.setChecklist(items);
  }
  removeItem(i: number) {
    this.setChecklist(this.checklist.filter((_, n) => n !== i));
  }

  val(key: string) {
    return this.s.modal?.values[key] ?? "";
  }
  set(key: string, value: string) {
    if (this.s.modal) this.s.modal.values[key] = value;
    delete this.errors[key];
  }
  onDocument(key: string, value: string) {
    this.set(key, maskDocument(value));
  }
  formatMoney(key: string) {
    const raw = this.val(key);
    if (raw) this.set(key, moneyInput(parseMoney(raw)));
  }
  picked(f: Field, e: { data: string; name: string }) {
    this.set(f.key, e.data);
    if (f.type === "file") {
      this.set(f.key + "Name", e.name);
      if (
        e.name &&
        this.s.modal &&
        "name" in this.s.modal.values &&
        !this.val("name")
      )
        this.set("name", e.name);
    }
  }

  validate(): boolean {
    this.errors = {};
    for (const f of this.s.modal?.fields ?? []) {
      const v = this.val(f.key);
      if (f.required && !v.trim()) this.errors[f.key] = "form.required";
      else if (
        f.type === "money" &&
        f.minMoney &&
        v &&
        parseMoney(v) < f.minMoney
      )
        this.errors[f.key] = "form.minMoney";
      else if (f.type === "email" && v && !/^\S+@\S+\.\S+$/.test(v))
        this.errors[f.key] = "form.email";
    }
    return Object.keys(this.errors).length === 0;
  }
  async submit() {
    const modal = this.s.modal;
    if (!modal || this.busy) return;
    this.formError = "";
    if (!this.validate()) {
      setTimeout(() =>
        this.dialog?.nativeElement
          .querySelector<HTMLElement>(
            ".field.invalid input, .field.invalid textarea, .field.invalid button",
          )
          ?.focus(),
      );
      return;
    }
    this.busy = true;
    try {
      await modal.run(modal.values);
      this.s.modal = null;
    } catch (error) {
      this.formError = this.s.errorText(error);
    } finally {
      this.busy = false;
    }
  }
  async confirmRun() {
    const c = this.s.confirm;
    if (!c || this.busy) return;
    this.busy = true;
    try {
      await c.run();
      this.s.confirm = null;
    } catch (error) {
      this.s.confirm = null;
      this.s.notify(this.s.errorText(error), undefined, true);
    } finally {
      this.busy = false;
    }
  }
  closeModal() {
    this.s.modal = null;
  }
  closeConfirm() {
    this.s.confirm = null;
  }

  @HostListener("document:keydown", ["$event"])
  keys(e: KeyboardEvent) {
    if (!this.s.modal && !this.s.confirm) return;
    if (e.key === "Escape") {
      this.s.modal = null;
      this.s.confirm = null;
    } else if (e.key === "Tab") {
      const nodes = [
        ...(this.dialog?.nativeElement.querySelectorAll<HTMLElement>(
          "button:not([disabled]):not([tabindex='-1']), input:not([hidden]):not([disabled]), textarea",
        ) ?? []),
      ];
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }
}
