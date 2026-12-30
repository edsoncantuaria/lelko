import { NgTemplateOutlet } from "@angular/common";
import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  QueryList,
  ViewChild,
  ViewChildren,
  inject,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Combobox } from "./combobox";
import { DatePicker } from "./datepicker";
import { FilePicker } from "./filepicker";
import { Icon } from "./icon";
import {
  documentErrorKey,
  isValidIsoDate,
  isValidMonth,
  isValidPhone,
  maskDocument,
  maskPhone,
  moneyInput,
  parseDecimal,
  parseMoney,
  percentInput,
} from "../core/format";
import type { ChecklistItem } from "../core/types";
import type { Field, ModalSpec } from "../core/modal.types";
import { lockScroll, unlockScroll } from "../core/scroll-lock";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import type { Option } from "../core/types";

/** Host único de modal de formulário, confirmação (alertdialog) e avisos (toast). */
@Component({
  selector: "app-dialogs",
  standalone: true,
  imports: [
    FormsModule,
    NgTemplateOutlet,
    Combobox,
    DatePicker,
    FilePicker,
    Icon,
    TPipe,
  ],
  templateUrl: "./dialogs.html",
  styleUrl: "./dialogs.css",
})
export class Dialogs implements OnDestroy {
  s = inject(Store);
  @ViewChildren("dialog") dialogs?: QueryList<ElementRef<HTMLElement>>;
  @ViewChild("confirmDialog")
  confirmDialog?: ElementRef<HTMLElement>;
  errors: Record<string, string> = {};
  formError = "";
  busy = false;
  newItem = "";
  moreOpen = false;
  private modalDepth = 0;
  private modalFocus: HTMLElement[] = [];
  private confirmFocus: HTMLElement | null = null;
  private lastConfirm: unknown = null;
  private locked = false;

  ngDoCheck() {
    const depth = this.s.modals.length;
    if (depth !== this.modalDepth) {
      if (depth > this.modalDepth) {
        const active = document.activeElement;
        this.modalFocus.push(
          active instanceof HTMLElement ? active : document.body,
        );
      } else {
        while (this.modalFocus.length > depth) {
          const back = this.modalFocus.pop();
          setTimeout(() => {
            if (back?.isConnected) back.focus();
            else if (this.s.modal) this.focusFirst();
          });
        }
      }
      this.modalDepth = depth;
      this.errors = {};
      this.formError = "";
      this.busy = false;
      this.moreOpen = false;
      this.newItem = "";
      if (this.s.modal) setTimeout(() => this.focusFirst());
    }
    if (this.s.confirm !== this.lastConfirm) {
      if (this.s.confirm) {
        const active = document.activeElement;
        this.confirmFocus =
          active instanceof HTMLElement ? active : document.body;
        setTimeout(() => this.focusConfirm());
      } else if (this.confirmFocus) {
        const back = this.confirmFocus;
        this.confirmFocus = null;
        setTimeout(() => back.isConnected && back.focus());
      }
      this.lastConfirm = this.s.confirm;
      this.busy = false;
    }
    const shouldLock = !!this.s.modal || !!this.s.confirm;
    if (shouldLock !== this.locked) {
      if (shouldLock) lockScroll();
      else unlockScroll();
      this.locked = shouldLock;
    }
  }
  ngOnDestroy() {
    if (this.locked) {
      unlockScroll();
      this.locked = false;
    }
  }

  private activeDialog(): HTMLElement | undefined {
    if (this.s.confirm) return this.confirmDialog?.nativeElement;
    return this.dialogs?.last?.nativeElement;
  }
  private focusFirst() {
    const el = this.dialogs?.last?.nativeElement;
    if (!el) return;
    (
      el.querySelector<HTMLElement>(
        "input:not([hidden]):not([disabled]), textarea, .combo-btn, .date-btn",
      ) ??
      el.querySelector<HTMLElement>("button.btn-primary, button.btn-danger")
    )?.focus();
  }
  private focusConfirm() {
    const el = this.confirmDialog?.nativeElement;
    if (!el) return;
    (
      el.querySelector<HTMLElement>("button.btn-ghost") ??
      el.querySelector<HTMLElement>("button")
    )?.focus();
  }

  /** Índices ímpares são os números de cartão. */
  splitCards(text: string) {
    return text.split(/(\d{4}(?: \d{4}){3})/);
  }
  primaryOf(m: ModalSpec) {
    return m.fields.filter((f) => !f.more);
  }
  moreOf(m: ModalSpec) {
    return m.fields.filter((f) => f.more);
  }
  optionsOf(f: Field): Option[] {
    return f.optionsFn ? f.optionsFn() : (f.options ?? []);
  }
  hasCreate(f: Field): boolean {
    if (!f.create) return false;
    return this.optionsOf(f).filter((o) => o.value !== "").length === 0;
  }
  idFor(mi: number, last: boolean, key: string) {
    return `f-${last ? "" : `bg${mi}-`}${key}`;
  }

  private checklistOf(m: ModalSpec): ChecklistItem[] {
    try {
      return JSON.parse(m.values["checklist"] || "[]") as ChecklistItem[];
    } catch {
      return [];
    }
  }
  checklist(m: ModalSpec) {
    return this.checklistOf(m);
  }
  setChecklist(m: ModalSpec, items: ChecklistItem[]) {
    m.values["checklist"] = JSON.stringify(items);
  }
  addItem(m: ModalSpec) {
    const label = this.newItem.trim();
    if (!label) return;
    this.setChecklist(m, [...this.checklistOf(m), { label, done: false }]);
    this.newItem = "";
  }
  toggleItem(m: ModalSpec, i: number) {
    const items = this.checklistOf(m);
    items[i].done = !items[i].done;
    this.setChecklist(m, items);
  }
  removeItem(m: ModalSpec, i: number) {
    this.setChecklist(
      m,
      this.checklistOf(m).filter((_, n) => n !== i),
    );
  }

  val(m: ModalSpec, key: string) {
    return m.values[key] ?? "";
  }
  set(m: ModalSpec, key: string, value: string) {
    m.values[key] = value;
    delete this.errors[key];
  }
  onDocument(m: ModalSpec, key: string, value: string) {
    this.set(m, key, maskDocument(value));
  }
  onPhone(m: ModalSpec, key: string, value: string) {
    this.set(m, key, maskPhone(value));
  }
  formatMoney(m: ModalSpec, key: string) {
    const raw = this.val(m, key);
    if (raw) this.set(m, key, moneyInput(parseMoney(raw)));
  }
  formatPercent(m: ModalSpec, key: string) {
    const raw = this.val(m, key);
    if (!raw) return;
    const n = parseDecimal(raw);
    if (Number.isFinite(n)) this.set(m, key, percentInput(n));
  }
  picked(m: ModalSpec, f: Field, e: { data: string; name: string }) {
    this.set(m, f.key, e.data);
    const nameKey = `${f.key}Name`;
    if (e.name && nameKey in m.values) this.set(m, nameKey, e.name);
    if (
      e.name &&
      "name" in m.values &&
      !this.val(m, "name") &&
      f.type === "file"
    )
      this.set(m, "name", e.name);
  }
  openCreate(m: ModalSpec, f: Field) {
    if (!f.create) return;
    f.create.run((id) => {
      m.values[f.key] = id;
      delete this.errors[f.key];
    });
  }

  private fieldError(f: Field, values: Record<string, string>): string {
    const raw = values[f.key] ?? "";
    const v = raw.trim();
    if (f.required && !v) return "form.required";
    if (!v) return "";
    if (f.validate) return f.validate(v);
    switch (f.type) {
      case "email":
        return /^\S+@\S+\.\S+$/.test(v) ? "" : "form.email";
      case "document":
        return documentErrorKey(v);
      case "phone":
        return isValidPhone(v) ? "" : "form.phone";
      case "date":
        return isValidIsoDate(v) ? "" : "form.date";
      case "month":
        return isValidMonth(v) ? "" : "form.month";
      case "money": {
        const cents = parseMoney(v);
        if (cents < 0) return "form.money";
        if (f.minMoney !== undefined && cents < f.minMoney)
          return "form.minMoney";
        if (f.maxMoney !== undefined && cents > f.maxMoney)
          return "form.maxMoney";
        return "";
      }
      case "percent": {
        const n = parseDecimal(v);
        if (!Number.isFinite(n)) return "form.number";
        if (f.min !== undefined && n < f.min) return "form.number";
        if (f.max !== undefined && n > f.max) return "form.number";
        return "";
      }
      case "number": {
        const n = Number(v);
        if (!Number.isFinite(n)) return "form.number";
        if (f.min !== undefined && n < f.min) return "form.number";
        if (f.max !== undefined && n > f.max) return "form.number";
        return "";
      }
      default:
        return "";
    }
  }
  onBlur(m: ModalSpec, f: Field) {
    if (
      ![
        "email",
        "document",
        "phone",
        "money",
        "percent",
        "number",
        "text",
      ].includes(f.type)
    )
      return;
    if (f.type === "money") this.formatMoney(m, f.key);
    if (f.type === "percent") this.formatPercent(m, f.key);
    if (f.type === "text") return;
    const error = this.fieldError(f, m.values);
    if (error) this.errors[f.key] = error;
    else delete this.errors[f.key];
  }

  validate(): boolean {
    const modal = this.s.modal;
    if (!modal) return false;
    this.errors = {};
    for (const f of modal.fields) {
      const error = this.fieldError(f, modal.values);
      if (error) this.errors[f.key] = error;
    }
    if (modal.validate) {
      const extra = modal.validate(modal.values);
      for (const [key, value] of Object.entries(extra))
        if (value) this.errors[key] = value;
    }
    const hasMoreError = modal.fields.some(
      (f) => f.more && !!this.errors[f.key],
    );
    if (hasMoreError) this.moreOpen = true;
    return Object.keys(this.errors).length === 0;
  }
  async submit() {
    const modal = this.s.modal;
    if (!modal || this.busy) return;
    this.formError = "";
    if (!this.validate()) {
      setTimeout(() =>
        this.dialogs?.last?.nativeElement
          .querySelector<HTMLElement>(
            ".field.invalid input:not([hidden]), .field.invalid textarea, .field.invalid .combo-btn, .field.invalid .date-btn, .field.invalid .btn",
          )
          ?.focus(),
      );
      return;
    }
    this.busy = true;
    try {
      await modal.run(modal.values);
      this.s.closeModal(modal);
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 401) {
        this.s.closeModal(modal);
        this.s.expireSession();
      } else {
        this.formError = this.s.errorText(error);
      }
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
      this.s.closeConfirm();
    } catch (error) {
      if (error instanceof Error && "status" in error && error.status === 401) {
        this.s.closeConfirm();
        this.s.expireSession();
      } else {
        this.s.closeConfirm();
        this.s.notify(this.s.errorText(error), undefined, "error");
      }
    } finally {
      this.busy = false;
    }
  }
  closeModal() {
    this.s.closeModal();
  }
  closeConfirm() {
    this.s.closeConfirm();
  }

  @HostListener("document:keydown", ["$event"])
  keys(e: KeyboardEvent) {
    if (!this.s.modal && !this.s.confirm) return;
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      if (this.s.confirm) this.s.closeConfirm();
      else this.s.closeModal();
      return;
    }
    if (e.key !== "Tab") return;
    const root = this.activeDialog();
    if (!root) return;
    const nodes = [
      ...root.querySelectorAll<HTMLElement>(
        "button:not([disabled]):not([tabindex='-1']), input:not([hidden]):not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])",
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
}
