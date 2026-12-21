import { Injectable } from "@angular/core";
import { api, ApiError } from "./api";
import { competenceLabel, todayIso } from "./format";
import { translate, type Lang } from "./i18n";
import type { ConfirmSpec, ModalSpec, Toast } from "./modal.types";
import {
  VIEWS,
  type Billing,
  type Row,
  type Task,
  type ViewKey,
} from "./types";

const LANG_KEY = "lelko.lang";

/** Estado único do app logado: dados do escritório, navegação, avisos e diálogos. */
@Injectable({ providedIn: "root" })
export class Store {
  lang: Lang = this.initialLang();
  me: Row | null = null;
  booting = true;
  resetToken = "";
  screen: "landing" | "auth" = "landing";
  authMode: "login" | "register" | "forgot" | "reset" = "login";

  view: ViewKey = "mesa";
  competence = todayIso().slice(0, 7);
  search = "";
  moreOpen = false;

  clients: Row[] = [];
  obligations: Row[] = [];
  tasks: Task[] = [];
  documents: Row[] = [];
  contracts: Row[] = [];
  feeCharges: Row[] = [];
  payments: Row[] = [];
  certidoes: Row[] = [];
  certificates: Row[] = [];
  users: Row[] = [];
  firm: Row = {};
  billing: Billing | null = null;
  report: Record<string, unknown> | null = null;
  reportFrom = "";
  reportTo = "";

  modal: ModalSpec | null = null;
  confirm: ConfirmSpec | null = null;
  clientDrawer: Row | null = null;
  toasts: Toast[] = [];
  private toastSeq = 0;

  private initialLang(): Lang {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === "pt" || saved === "en" || saved === "es") return saved;
    const nav = navigator.language.slice(0, 2);
    return nav === "en" || nav === "es" ? nav : "pt";
  }
  setLang(lang: Lang) {
    this.lang = lang;
    localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang === "pt" ? "pt-BR" : lang;
    document.title = translate(lang, "meta.title");
  }
  t(key: string, params?: Record<string, string | number>) {
    return translate(this.lang, key, params);
  }
  get competenceText() {
    return competenceLabel(this.lang, this.competence);
  }

  api = api;

  async boot() {
    const params = new URLSearchParams(location.search);
    this.resetToken = params.get("reset") ?? "";
    if (this.resetToken) {
      this.screen = "auth";
      this.authMode = "reset";
    }
    this.setLang(this.lang);
    try {
      this.me = await api<Row>("/api/me");
      await this.reload();
      this.readHash();
    } catch {
      this.me = null;
    }
    this.booting = false;
  }

  async reload() {
    const [
      clients,
      obligations,
      tasks,
      documents,
      fees,
      certidoes,
      certificates,
      team,
      billing,
    ] = await Promise.all([
      api<{ clients: Row[] }>("/api/clients"),
      api<{ obligations: Row[] }>("/api/obligations"),
      api<{ tasks: Task[] }>("/api/tasks"),
      api<{ documents: Row[] }>("/api/documents"),
      api<{ contracts: Row[]; charges: Row[]; payments: Row[] }>("/api/fees"),
      api<{ certidoes: Row[] }>("/api/certidoes"),
      api<{ certificates: Row[] }>("/api/certificates"),
      api<{ users: Row[]; firm: Row }>("/api/team"),
      api<Billing>("/api/billing"),
    ]);
    this.clients = clients.clients;
    this.obligations = obligations.obligations;
    this.tasks = tasks.tasks;
    this.documents = documents.documents;
    this.contracts = fees.contracts;
    this.feeCharges = fees.charges;
    this.payments = fees.payments;
    this.certidoes = certidoes.certidoes;
    this.certificates = certificates.certificates;
    this.users = team.users;
    this.firm = team.firm;
    this.billing = billing;
    await this.loadReport();
  }
  async loadReport() {
    const q = new URLSearchParams();
    if (this.reportFrom) q.set("from", this.reportFrom);
    if (this.reportTo) q.set("to", this.reportTo);
    this.report = await api<Record<string, unknown>>(`/api/report?${q}`);
  }
  async refreshMe() {
    this.me = await api<Row>("/api/me");
  }

  // ---------- navegação ----------
  go(view: ViewKey) {
    this.view = view;
    this.moreOpen = false;
    this.clientDrawer = null;
    this.search = "";
    if (location.hash !== `#/${view}`)
      history.replaceState(null, "", `#/${view}`);
    window.scrollTo({ top: 0 });
  }
  private readHash() {
    const key = location.hash.replace("#/", "") as ViewKey;
    if (VIEWS.includes(key)) this.view = key;
  }
  shiftCompetence(delta: number) {
    const [y, m] = this.competence.split("-").map(Number);
    this.competence = new Date(Date.UTC(y, m - 1 + delta, 1))
      .toISOString()
      .slice(0, 7);
  }
  openAuth(mode: "login" | "register") {
    this.authMode = mode;
    this.screen = "auth";
  }
  async logout() {
    await api("/api/auth/logout", "POST", {}).catch(() => undefined);
    this.me = null;
    this.screen = "landing";
    this.view = "mesa";
    history.replaceState(null, "", location.pathname);
  }

  // ---------- avisos e diálogos ----------
  notify(text: string, action?: Toast["action"], error = false) {
    const toast: Toast = { id: ++this.toastSeq, text, error, action };
    this.toasts = [...this.toasts, toast];
    setTimeout(() => this.dismiss(toast.id), action ? 8000 : 4500);
  }
  dismiss(id: number) {
    this.toasts = this.toasts.filter((t) => t.id !== id);
  }
  errorText(error: unknown): string {
    return error instanceof ApiError || error instanceof Error
      ? error.message
      : String(error);
  }
  /** Executa uma ação e mostra o erro em aviso, sem perder o que está na tela. */
  async guard(fn: () => Promise<void>) {
    try {
      await fn();
    } catch (error) {
      this.notify(this.errorText(error), undefined, true);
    }
  }
  openModal(spec: ModalSpec) {
    this.modal = spec;
  }
  ask(spec: ConfirmSpec) {
    this.confirm = spec;
  }
}
