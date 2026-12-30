import {
  Component,
  ElementRef,
  HostListener,
  OnDestroy,
  ViewChild,
  inject,
} from "@angular/core";
import { lockScroll, unlockScroll } from "../core/scroll-lock";
import { Counters, counters } from "../core/selectors";
import { Store } from "../core/store";
import { TPipe } from "../core/t.pipe";
import type { ViewKey } from "../core/types";
import { Avatar } from "../ui/avatar";
import { DatePicker } from "../ui/datepicker";
import { Icon } from "../ui/icon";
import { Lang } from "../ui/lang";
import { Mark } from "../ui/mark";
import { Dialogs } from "../ui/dialogs";
import { CalendarView } from "../views/calendario";
import { CertidoesView } from "../views/certidoes";
import { CertificadosView } from "../views/certificados";
import { ClientDrawer } from "../views/client-drawer";
import { ClientesView } from "../views/clientes";
import { ContaView } from "../views/conta";
import { DocumentosView } from "../views/documentos";
import { HonorariosView } from "../views/honorarios";
import { MesaView } from "../views/mesa";
import { RelatorioView } from "../views/relatorio";
import { TarefasView } from "../views/tarefas";
import { ClientSearch } from "./client-search";

interface NavItem {
  view: ViewKey;
  icon: string;
  counter?: keyof Counters;
}
interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV: NavGroup[] = [
  {
    label: "nav.operation",
    items: [
      { view: "mesa", icon: "stamp", counter: "mesa" },
      { view: "calendario", icon: "calendar", counter: "calendario" },
      { view: "tarefas", icon: "tasks", counter: "tarefas" },
      { view: "documentos", icon: "folder" },
    ],
  },
  {
    label: "nav.portfolio",
    items: [
      { view: "clientes", icon: "users", counter: "clientes" },
      { view: "certidoes", icon: "file", counter: "certidoes" },
      { view: "certificados", icon: "cert", counter: "certificados" },
    ],
  },
  {
    label: "nav.finance",
    items: [
      { view: "honorarios", icon: "wallet", counter: "honorarios" },
      { view: "relatorio", icon: "gauge" },
    ],
  },
];
const BOTTOM: ViewKey[] = ["mesa", "calendario", "tarefas", "clientes"];

/** Contadores que são exceção acionável; volume normal (mesa, tarefas, clientes) não vira ponto. */
const DOT_COUNTERS: (keyof Counters)[] = [
  "calendario",
  "certidoes",
  "certificados",
  "honorarios",
];
const SIDE_KEY = "lelko.side";

/** Casca do app: sidebar de competência no desktop, barra inferior + "Mais" no celular. */
@Component({
  selector: "app-shell",
  standalone: true,
  imports: [
    Avatar,
    DatePicker,
    Icon,
    Lang,
    Mark,
    TPipe,
    ClientSearch,
    Dialogs,
    ClientDrawer,
    MesaView,
    CalendarView,
    TarefasView,
    DocumentosView,
    ClientesView,
    CertidoesView,
    CertificadosView,
    HonorariosView,
    RelatorioView,
    ContaView,
  ],
  templateUrl: "./shell.html",
  styleUrl: "./shell.css",
})
export class Shell implements OnDestroy {
  s = inject(Store);
  @ViewChild("sheet") sheet?: ElementRef<HTMLElement>;
  @ViewChild("marker") marker?: ElementRef<HTMLElement>;
  @ViewChild("moreBtn") moreBtn?: ElementRef<HTMLButtonElement>;
  private moreLocked = false;
  ngDoCheck() {
    if (this.s.moreOpen && !this.moreLocked) {
      this.moreLocked = true;
      lockScroll();
      setTimeout(() =>
        this.sheet?.nativeElement.querySelector<HTMLElement>("button")?.focus(),
      );
    } else if (!this.s.moreOpen && this.moreLocked) {
      this.moreLocked = false;
      unlockScroll();
    }
  }
  /** O filete esquerdo desliza até o item ativo (só transform/opacity). */
  ngAfterViewChecked() {
    const marker = this.marker?.nativeElement;
    if (!marker) return;
    const on = marker.parentElement?.querySelector<HTMLElement>(".item.on");
    marker.style.opacity = on ? "1" : "0";
    if (on) marker.style.transform = `translateY(${on.offsetTop}px)`;
  }
  ngOnDestroy() {
    if (this.moreLocked) unlockScroll();
  }
  closeMore() {
    this.s.moreOpen = false;
    this.moreBtn?.nativeElement.focus();
  }
  @HostListener("document:keydown.escape", ["$event"])
  escape(e: KeyboardEvent) {
    if (
      this.s.moreOpen &&
      !this.s.modal &&
      !this.s.confirm &&
      !this.s.clientDrawer
    ) {
      e.preventDefault();
      e.stopPropagation();
      this.closeMore();
    }
  }
  @HostListener("document:keydown", ["$event"])
  sheetKeys(e: KeyboardEvent) {
    if (
      e.key !== "Tab" ||
      !this.s.moreOpen ||
      this.s.modal ||
      this.s.confirm ||
      this.s.clientDrawer
    )
      return;
    const root = this.sheet?.nativeElement;
    if (!root) return;
    const nodes = [
      ...root.querySelectorAll<HTMLElement>(
        "button:not([disabled]), a[href], input:not([hidden])",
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
  nav = NAV;
  bottom = BOTTOM;
  collapsed = localStorage.getItem(SIDE_KEY) === "rail";
  get count(): Counters {
    return counters(this.s);
  }
  /** Ponto de status sem número: só onde há pendência real (> 0). */
  dot(item: NavItem): boolean {
    return (
      !!item.counter &&
      DOT_COUNTERS.includes(item.counter) &&
      this.count[item.counter] > 0
    );
  }
  toggleSide() {
    this.collapsed = !this.collapsed;
    localStorage.setItem(SIDE_KEY, this.collapsed ? "rail" : "full");
  }
  iconOf(view: ViewKey) {
    return (
      this.nav.flatMap((g) => g.items).find((i) => i.view === view)?.icon ??
      "info"
    );
  }
  get overflow(): ViewKey[] {
    return this.nav
      .flatMap((g) => g.items.map((i) => i.view))
      .filter((v) => !BOTTOM.includes(v))
      .concat("conta");
  }
  setCompetence(value: string) {
    if (value) this.s.competence = value;
  }
  async logout() {
    await this.s.logout();
  }
}
