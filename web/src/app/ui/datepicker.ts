import {
  Component,
  ElementRef,
  EventEmitter,
  HostListener,
  Input,
  Output,
  ViewChild,
  inject,
} from "@angular/core";
import { Icon } from "./icon";
import { placePopover } from "./popover";
import { TPipe } from "../core/t.pipe";
import { Store } from "../core/store";
import { dateText, locale, monthName, todayIso } from "../core/format";

interface Cell {
  iso: string;
  day: number;
  inMonth: boolean;
}

/** Calendário próprio (data AAAA-MM-DD) e seletor de mês/competência (AAAA-MM). */
@Component({
  selector: "app-date",
  standalone: true,
  imports: [Icon, TPipe],
  template: `
    <button
      #btn
      type="button"
      class="date-btn"
      aria-haspopup="dialog"
      [attr.aria-expanded]="open"
      [attr.aria-label]="label || null"
      [attr.id]="inputId || null"
      (click)="toggle()"
      (keydown)="onKey($event)"
    >
      <app-icon name="calendar" [size]="15" />
      <span [class.placeholder]="!value">{{ shown }}</span>
    </button>
    @if (open) {
      <div
        #pop
        class="popover"
        role="dialog"
        [attr.aria-label]="label || null"
        (keydown.escape)="onEscape($event)"
      >
        <div class="head">
          <button
            type="button"
            class="nav"
            [attr.aria-label]="'common.prev' | t"
            (click)="shift(-1)"
          >
            <app-icon name="left" [size]="15" />
          </button>
          <strong>{{ title }}</strong>
          <button
            type="button"
            class="nav"
            [attr.aria-label]="'common.next' | t"
            (click)="shift(1)"
          >
            <app-icon name="right" [size]="15" />
          </button>
        </div>
        @if (mode === "month") {
          <div class="months">
            @for (m of months; track m) {
              <button
                type="button"
                [class.sel]="monthIso(m) === value"
                (click)="pick(monthIso(m))"
              >
                {{ monthLabel(m) }}
              </button>
            }
          </div>
        } @else {
          <div class="week">
            @for (w of weekdays; track $index) {
              <span>{{ w }}</span>
            }
          </div>
          <div class="days">
            @for (c of cells; track c.iso) {
              <button
                type="button"
                [class.out]="!c.inMonth"
                [class.sel]="c.iso === value"
                [class.today]="c.iso === today"
                (click)="pick(c.iso)"
              >
                {{ c.day }}
              </button>
            }
          </div>
        }
        <div class="foot">
          @if (clearable && value) {
            <button type="button" class="link" (click)="pick('')">
              {{ "common.clear" | t }}
            </button>
          }
          <button
            type="button"
            class="link"
            (click)="pick(mode === 'month' ? today.slice(0, 7) : today)"
          >
            {{ (mode === "month" ? "common.thisMonth" : "common.today") | t }}
          </button>
        </div>
      </div>
    }
  `,
  styleUrl: "./datepicker.css",
})
export class DatePicker {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private store = inject(Store);
  @Input() value = "";
  @Input() mode: "date" | "month" = "date";
  @Input() label = "";
  @Input() inputId = "";
  @Input() clearable = true;
  @Output() valueChange = new EventEmitter<string>();
  @ViewChild("btn") btn?: ElementRef<HTMLButtonElement>;
  @ViewChild("pop") set pop(el: ElementRef<HTMLElement> | undefined) {
    if (el && this.btn)
      placePopover(this.btn.nativeElement, el.nativeElement, 260);
  }
  open = false;
  view = todayIso().slice(0, 7);
  readonly months = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
  readonly today = todayIso();

  get lang() {
    return this.store.lang;
  }
  get shown() {
    if (!this.value) return this.store.t("common.pick");
    if (this.mode === "month") {
      const [y, m] = this.value.split("-").map(Number);
      return `${monthName(this.lang, m, "long")} ${y}`;
    }
    return dateText(this.lang, this.value);
  }
  get title() {
    const [y, m] = this.view.split("-").map(Number);
    return this.mode === "month"
      ? String(y)
      : `${monthName(this.lang, m, "long")} ${y}`;
  }
  get weekdays() {
    return Array.from({ length: 7 }, (_, i) =>
      new Date(Date.UTC(2026, 11, 13 + i)).toLocaleDateString(
        locale(this.lang),
        {
          weekday: "narrow",
          timeZone: "UTC",
        },
      ),
    );
  }
  get cells(): Cell[] {
    const [y, m] = this.view.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const start = new Date(first);
    start.setUTCDate(1 - first.getUTCDay());
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      return {
        iso: d.toISOString().slice(0, 10),
        day: d.getUTCDate(),
        inMonth: d.getUTCMonth() === m - 1,
      };
    });
  }
  monthIso(m: number) {
    return `${this.view.slice(0, 4)}-${String(m).padStart(2, "0")}`;
  }
  monthLabel(m: number) {
    return monthName(this.lang, m, "short");
  }
  toggle() {
    if (this.open) return this.close();
    this.view = (this.value || this.today).slice(0, 7);
    this.open = true;
  }
  close() {
    this.open = false;
    this.btn?.nativeElement.focus();
  }
  shift(delta: number) {
    const [y, m] = this.view.split("-").map(Number);
    const next =
      this.mode === "month"
        ? new Date(Date.UTC(y + delta, m - 1, 1))
        : new Date(Date.UTC(y, m - 1 + delta, 1));
    this.view = next.toISOString().slice(0, 7);
  }
  pick(value: string) {
    this.value = value;
    this.valueChange.emit(value);
    this.close();
  }
  onKey(e: KeyboardEvent) {
    if (e.key === "Escape" && this.open) {
      e.preventDefault();
      e.stopPropagation();
      this.close();
    }
  }
  onEscape(e: Event) {
    e.preventDefault();
    e.stopPropagation();
    this.close();
  }
  private ownLabel(target: EventTarget | null): boolean {
    const label = target instanceof Element ? target.closest("label") : null;
    return !!label && !!this.inputId && label.htmlFor === this.inputId;
  }
  @HostListener("document:click", ["$event"])
  outside(e: MouseEvent) {
    if (
      this.open &&
      !this.host.nativeElement.contains(e.target as Node) &&
      !this.ownLabel(e.target)
    )
      this.open = false;
  }
  @HostListener("window:resize")
  reflow() {
    this.open = false;
  }
}
