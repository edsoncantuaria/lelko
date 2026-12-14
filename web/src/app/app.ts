import { CommonModule } from "@angular/common";
import {
  ChangeDetectorRef,
  Component,
  HostListener,
  OnInit,
  inject,
} from "@angular/core";
import { FormsModule } from "@angular/forms";
import * as actions from "./actions";
import * as data from "./data";
import * as forms from "./forms";
import * as submit from "./submit";
import { REGIME_LABELS, STRINGS, type Lang } from "./i18n";
import { StateChevron } from "./state-chevron";
import type { ChecklistItem, Field, Row } from "./types";

const todayIso = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

@Component({
  selector: "app-root",
  standalone: true,
  imports: [CommonModule, FormsModule, StateChevron],
  templateUrl: "./app.html",
  styleUrls: ["./app.css"],
})
export class App implements OnInit {
  private cdr = inject(ChangeDetectorRef);
  refresh(): void {
    this.cdr.detectChanges();
  }
  @HostListener("click")
  @HostListener("keyup")
  @HostListener("change")
  onInteract(): void {
    setTimeout(() => this.refresh(), 0);
  }
  lang: Lang = "pt";
  readonly langOptions: {
    value: Lang;
    code: string;
    name: string;
    flag: string;
  }[] = [
    {
      value: "pt",
      code: "PT",
      name: "Português (Brasil)",
      flag: "assets/flags/br.svg",
    },
    {
      value: "en",
      code: "EN",
      name: "English (United States)",
      flag: "assets/flags/us.svg",
    },
    {
      value: "es",
      code: "ES",
      name: "Español (España)",
      flag: "assets/flags/es.svg",
    },
  ];
  get currentLang() {
    return (
      this.langOptions.find((o) => o.value === this.lang) ?? this.langOptions[0]
    );
  }
  me: Row | null = null;
  loading = true;
  authMode: "login" | "register" | "forgot" | "reset" = "login";
  auth = { firmName: "", name: "", email: "", password: "" };
  resetToken = "";
  view = "calendar";
  competence = todayIso().slice(0, 7);
  calendarMonth = todayIso().slice(0, 7);
  selectedDay = "";
  search = "";
  toast = "";
  toastError = false;
  infoOpen = "";
  moreOpen = false;
  openPicker = "";

  // Balancete de demonstração da landing: virar a folha por competência.
  demoMonth = 0;
  demoRows: {
    client: string;
    regime: string;
    item: string;
    due: string;
    done: boolean;
  }[][] = [
    [
      {
        client: "Padaria Trigo Real",
        regime: "Simples",
        item: "DAS",
        due: "20",
        done: true,
      },
      {
        client: "Clínica Vitta",
        regime: "Presumido",
        item: "DCTFWeb",
        due: "15",
        done: true,
      },
      {
        client: "Transportes Vale",
        regime: "Real",
        item: "EFD-Contribuições",
        due: "14",
        done: false,
      },
      {
        client: "Loja Mirante",
        regime: "Simples",
        item: "Honorários · parcial",
        due: "10",
        done: false,
      },
      {
        client: "Oficina Central",
        regime: "MEI",
        item: "Certidão negativa",
        due: "28",
        done: true,
      },
    ],
    [
      {
        client: "Padaria Trigo Real",
        regime: "Simples",
        item: "DAS",
        due: "20",
        done: false,
      },
      {
        client: "Clínica Vitta",
        regime: "Presumido",
        item: "Folha · eSocial",
        due: "07",
        done: false,
      },
      {
        client: "Transportes Vale",
        regime: "Real",
        item: "SPED Fiscal",
        due: "25",
        done: false,
      },
      {
        client: "Loja Mirante",
        regime: "Simples",
        item: "Honorários · 2ª parcela",
        due: "10",
        done: false,
      },
      {
        client: "Oficina Central",
        regime: "MEI",
        item: "Certificado digital · validade",
        due: "30",
        done: false,
      },
    ],
  ];
  get demoDone(): number {
    return this.demoRows[this.demoMonth].filter((r) => r.done).length;
  }
  clients: Row[] = [];
  obligations: Row[] = [];
  tasks: (Row & { checklist: ChecklistItem[] })[] = [];
  documents: Row[] = [];
  contracts: Row[] = [];
  feeCharges: Row[] = [];
  certidoes: Row[] = [];
  certificates: Row[] = [];
  users: Row[] = [];
  firm: Row = {};
  billing: {
    plan: string;
    plans: Row[];
    usage: { clients: number; users: number };
    charges: Row[];
  } | null = null;
  report: Record<string, unknown> | null = null;
  reportFrom = "";
  reportTo = "";
  billingForm = {
    plan: "escritorio",
    provider: "pix",
    amount: "299,00",
    installments: "1",
  };
  lastCharge: Row | null = null;

  modal: { kind: string; title: string; fields: Field[]; id: string } | null =
    null;
  form: Record<string, string> = {};
  checklist: ChecklistItem[] = [];
  newChecklistLabel = "";
  confirmState: { title: string; action: () => Promise<void> } | null = null;

  get t(): Record<string, string> {
    return STRINGS[this.lang];
  }
  get nav(): { key: string; label: string }[] {
    return [
      { key: "calendar", label: this.t["calendar"] },
      { key: "clients", label: this.t["clients"] },
      { key: "obligations", label: this.t["obligations"] },
      { key: "tasks", label: this.t["tasks"] },
      { key: "documents", label: this.t["documents"] },
      { key: "fees", label: this.t["fees"] },
      { key: "certidoes", label: this.t["certidoes"] },
      { key: "report", label: this.t["report"] },
      { key: "plan", label: this.t["plan"] },
    ];
  }

  async ngOnInit(): Promise<void> {
    const params = new URLSearchParams(location.search);
    this.resetToken = params.get("reset") ?? "";
    if (this.resetToken) this.authMode = "reset";
    try {
      this.me = await this.api("/api/me");
      await this.reloadAll();
    } catch {
      this.me = null;
    }
    this.loading = false;
    this.refresh();
  }

  async api(path: string, method = "GET", payload?: unknown): Promise<never> {
    const res = await fetch(path, {
      method,
      headers: { "Content-Type": "application/json" },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    if (!res.ok) throw new Error(data.error ?? `Erro ${res.status}`);
    return data as never;
  }

  showToast(message: string, error = false): void {
    this.toast = message;
    this.toastError = error;
    setTimeout(() => {
      this.toast = "";
      this.refresh();
    }, 4200);
  }
  async guard(fn: () => Promise<void>): Promise<void> {
    try {
      await fn();
    } catch (error) {
      this.showToast(
        error instanceof Error ? error.message : String(error),
        true,
      );
    } finally {
      this.refresh();
    }
  }

  async reloadAll(): Promise<void> {
    await data.reloadAll(this);
  }
  async loadReport(): Promise<void> {
    await data.loadReport(this);
  }
  // ---------- autenticação ----------
  async doAuth(): Promise<void> {
    await this.guard(async () => {
      if (this.authMode === "register")
        await this.api("/api/auth/register", "POST", this.auth);
      else if (this.authMode === "login")
        await this.api("/api/auth/login", "POST", {
          email: this.auth.email,
          password: this.auth.password,
        });
      else if (this.authMode === "forgot") {
        await this.api("/api/auth/forgot", "POST", { email: this.auth.email });
        this.showToast(
          this.lang === "pt"
            ? "Se o e-mail existir, o link foi enviado."
            : "OK",
        );
        this.authMode = "login";
        return;
      } else {
        await this.api("/api/auth/reset", "POST", {
          token: this.resetToken,
          password: this.auth.password,
        });
        this.authMode = "login";
        return;
      }
      this.me = await this.api("/api/me");
      await this.reloadAll();
    });
  }
  async logout(): Promise<void> {
    await this.api("/api/auth/logout", "POST", {}).catch(() => undefined);
    this.me = null;
    this.view = "calendar";
  }

  // ---------- formatação e rótulos ----------
  money(cents: unknown): string {
    return (Number(cents ?? 0) / 100).toLocaleString(
      this.lang === "en" ? "en-US" : this.lang === "es" ? "es-ES" : "pt-BR",
      { style: "currency", currency: "BRL" },
    );
  }
  date(value: unknown): string {
    const s = String(value ?? "");
    if (!/^\d{4}-\d{2}-\d{2}/.test(s)) return s;
    const [y, m, d] = s.slice(0, 10).split("-");
    return this.lang === "en" ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
  }
  regimeLabel(regime: unknown): string {
    return REGIME_LABELS[this.lang][String(regime)] ?? String(regime);
  }
  stateLabel(state: unknown): string {
    const map: Record<string, string> = {
      atrasada: this.t["late"],
      entregue: this.t["delivered"],
      entregue_atrasada: this.t["deliveredLate"],
      pendente: this.t["pending"],
      em_andamento: this.t["inProgress"],
      dispensada: this.t["waived"],
      aberta: this.t["open"],
      concluida: this.t["done"],
      recebido: this.t["received"],
      vencido: this.t["overdue"],
      parcial: this.t["partial"],
      parcial_vencido: this.t["partialOverdue"],
      aberto: this.t["open"],
      valida: this.t["valid"],
      vencendo: this.t["expiring"],
      vencida: this.t["expired"],
    };
    return map[String(state)] ?? String(state);
  }
  dotClass(state: unknown): string {
    const s = String(state);
    if (["entregue", "recebido", "valida", "concluida"].includes(s))
      return "dot ok";
    if (["atrasada", "vencido", "vencida", "parcial_vencido"].includes(s))
      return "dot err";
    if (["entregue_atrasada", "vencendo", "parcial"].includes(s))
      return "dot warn";
    return "dot accent";
  }
  initials(name: unknown): string {
    return String(name ?? "?")
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? "")
      .join("");
  }
  competenceLabel(comp: string): string {
    const [y, m] = comp.split("-").map(Number);
    return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString(
      this.lang === "en" ? "en-US" : this.lang === "es" ? "es-ES" : "pt-BR",
      { month: "long", year: "numeric", timeZone: "UTC" },
    );
  }
  shiftCompetence(delta: number): void {
    const [y, m] = this.competence.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    this.competence = d.toISOString().slice(0, 7);
    this.calendarMonth = this.competence;
  }
  shiftCalendar(delta: number): void {
    const [y, m] = this.calendarMonth.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    this.calendarMonth = d.toISOString().slice(0, 7);
  }

  // ---------- calendário ----------
  get calendarDays(): {
    date: string;
    day: number;
    inMonth: boolean;
    count: number;
    late: number;
    alerts: number;
  }[] {
    const [y, m] = this.calendarMonth.split("-").map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const start = new Date(first);
    start.setUTCDate(1 - first.getUTCDay());
    const days = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(start);
      d.setUTCDate(start.getUTCDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const due = this.obligations.filter((o) => o["dueDate"] === iso);
      days.push({
        date: iso,
        day: d.getUTCDate(),
        inMonth: d.getUTCMonth() === m - 1,
        count: due.length,
        late: due.filter((o) => o["state"] === "atrasada").length,
        alerts: this.alerts.filter(
          (a) => String(a["expiresAt"] ?? "").slice(0, 10) === iso,
        ).length,
      });
    }
    return days;
  }
  get weekdayLabels(): string[] {
    const base = new Date(Date.UTC(2026, 11, 13));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(base);
      d.setUTCDate(base.getUTCDate() + i);
      return d.toLocaleDateString(
        this.lang === "en" ? "en-US" : this.lang === "es" ? "es-ES" : "pt-BR",
        { weekday: "short", timeZone: "UTC" },
      );
    });
  }
  get dayObligations(): Row[] {
    return this.obligations.filter((o) => o["dueDate"] === this.selectedDay);
  }
  get dayTasks(): (Row & { checklist: ChecklistItem[] })[] {
    return this.tasks.filter((t) => t["dueDate"] === this.selectedDay);
  }
  get dayAlerts(): Row[] {
    return this.alerts.filter(
      (a) => String(a["expiresAt"] ?? "").slice(0, 10) === this.selectedDay,
    );
  }
  get competenceObligations(): Row[] {
    const q = this.search.toLowerCase();
    return this.obligations.filter(
      (o) =>
        o["competence"] === this.competence &&
        (!q ||
          String(o["clientName"]).toLowerCase().includes(q) ||
          String(o["name"]).toLowerCase().includes(q) ||
          String(o["code"]).toLowerCase().includes(q)),
    );
  }
  get obligationGroups(): {
    client: string;
    done: number;
    total: number;
    pct: number;
    rows: Row[];
  }[] {
    const groups = new Map<string, Row[]>();
    for (const o of this.competenceObligations) {
      const key = String(o["clientName"] ?? "—");
      groups.set(key, [...(groups.get(key) ?? []), o]);
    }
    return [...groups.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([client, rows]) => {
        const done = rows.filter((o) =>
          ["entregue", "entregue_atrasada", "dispensada"].includes(
            String(o["state"]),
          ),
        ).length;
        return {
          client,
          done,
          total: rows.length,
          pct: rows.length ? Math.round((done / rows.length) * 100) : 0,
          rows,
        };
      });
  }
  get filteredClients(): Row[] {
    const q = this.search.toLowerCase();
    return this.clients.filter(
      (c) =>
        !q ||
        String(c["name"]).toLowerCase().includes(q) ||
        String(c["document"]).toLowerCase().includes(q),
    );
  }
  get filteredDocuments(): Row[] {
    const q = this.search.toLowerCase();
    return this.documents.filter(
      (d) =>
        !q ||
        String(d["name"]).toLowerCase().includes(q) ||
        String(d["clientName"]).toLowerCase().includes(q) ||
        String(d["category"]).toLowerCase().includes(q),
    );
  }
  alertFilter: "" | "vencida" | "vencendo" = "";
  get filteredAlerts(): Row[] {
    if (!this.alertFilter) return this.alerts;
    return this.alerts.filter((a) => a["state"] === this.alertFilter);
  }
  clientOf(alert: Row): Row | undefined {
    const clientId = alert["clientId"] ?? alert["client_id"];
    return this.clients.find((c) => c["id"] === clientId);
  }
  openAlertClient(alert: Row): void {
    const client = this.clientOf(alert);
    if (client) this.editClient(client);
  }
  firmDemo(): boolean {
    return String(this.me?.["firmName"] ?? "").includes("(dados fictícios)");
  }
  firmLabel(): string {
    return String(this.me?.["firmName"] ?? "").replace(
      " (dados fictícios)",
      "",
    );
  }
  get alerts(): Row[] {
    const rows: Row[] = [
      ...this.certificates
        .filter((c) => c["state"] !== "valida")
        .map((c): Row => ({ ...c, alertKind: "certificado" })),
      ...this.certidoes
        .filter((c) => c["state"] !== "valida")
        .map((c): Row => ({ ...c, alertKind: "certidao" })),
    ];
    return rows.sort((a, b) => Number(a["daysLeft"]) - Number(b["daysLeft"]));
  }
  reportRows(key: string): Row[] {
    return (this.report?.[key] as Row[]) ?? [];
  }
  reportFees(): Row {
    return (this.report?.["fees"] as Row) ?? {};
  }

  // ---------- ações ----------
  async generateObligations(): Promise<void> {
    await actions.generateObligations(this);
  }
  async generateFees(): Promise<void> {
    await actions.generateFees(this);
  }
  async sendReminders(): Promise<void> {
    await actions.sendReminders(this);
  }
  async toggleTaskItem(
    task: Row & { checklist: ChecklistItem[] },
    index: number,
  ): Promise<void> {
    await actions.toggleTaskItem(this, task, index);
  }
  async download(kind: "documents" | "certidoes", row: Row): Promise<void> {
    await actions.download(this, kind, row);
  }
  confirmDelete(title: string, path: string): void {
    actions.confirmDelete(this, title, path);
  }
  async runConfirm(): Promise<void> {
    await actions.runConfirm(this);
  }
  // ---------- modal genérico ----------
  clientOptions(): { value: string; label: string }[] {
    return this.clients
      .filter((c) => c["active"])
      .map((c) => ({ value: String(c["id"]), label: String(c["name"]) }));
  }
  userOptions(): { value: string; label: string }[] {
    return [
      { value: "", label: "—" },
      ...this.users
        .filter((u) => u["active"])
        .map((u) => ({ value: String(u["id"]), label: String(u["name"]) })),
    ];
  }
  openModal(
    kind: string,
    title: string,
    fields: Field[],
    values: Record<string, string>,
    id = "",
  ): void {
    this.modal = { kind, title, fields, id };
    this.form = { ...values };
    this.openPicker = "";
  }
  pickerLabel(field: Field): string {
    return (
      field.options?.find((o) => o.value === this.form[field.key])?.label ?? "—"
    );
  }
  onFile(field: Field, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.form[field.key] = String(reader.result ?? "");
      if (field.type === "file" && !this.form["name"])
        this.form["name"] = file.name;
      if (field.type === "file") this.form[field.key + "Name"] = file.name;
      this.refresh();
    };
    reader.readAsDataURL(file);
  }
  parseMoney(value: string): number {
    const normalized = value.replace(/\./g, "").replace(",", ".");
    return Math.round(Number(normalized || 0) * 100);
  }
  moneyInput(cents: unknown): string {
    return (Number(cents ?? 0) / 100).toFixed(2).replace(".", ",");
  }

  newClient(): void {
    forms.newClient(this);
  }
  editClient(client: Row): void {
    forms.editClient(this, client);
  }
  newCertificate(): void {
    forms.newCertificate(this);
  }
  editObligation(obligation: Row): void {
    forms.editObligation(this, obligation);
  }
  newObligation(): void {
    forms.newObligation(this);
  }
  newTask(task?: Row & { checklist: ChecklistItem[] }): void {
    forms.newTask(this, task);
  }
  newDocument(): void {
    forms.newDocument(this);
  }
  newCertidao(): void {
    forms.newCertidao(this);
  }
  newContract(contract?: Row): void {
    forms.newContract(this, contract);
  }
  readjustContract(contract: Row): void {
    forms.readjustContract(this, contract);
  }
  payFee(charge: Row): void {
    forms.payFee(this, charge);
  }
  newUser(): void {
    forms.newUser(this);
  }
  editUser(user: Row): void {
    forms.editUser(this, user);
  }
  editFirm(): void {
    forms.editFirm(this);
  }
  async submitModal(): Promise<void> {
    await submit.submitModal(this);
  }
  async createBillingCharge(): Promise<void> {
    await submit.createBillingCharge(this);
  }
  setLang(lang: Lang): void {
    this.lang = lang;
    this.openPicker = "";
  }
}
