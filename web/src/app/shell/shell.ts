import { Component, inject } from "@angular/core";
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
export class Shell {
  s = inject(Store);
  nav = NAV;
  bottom = BOTTOM;
  get count(): Counters {
    return counters(this.s);
  }
  badge(item: NavItem): number {
    return item.counter ? this.count[item.counter] : 0;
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
