import { Injectable } from "@angular/core";
import { api, ApiError } from "./api";
import { competenceLabel, todayIso } from "./format";
import { translate, type Lang } from "./i18n";
import type { ConfirmSpec, ModalSpec, Toast, ToastLevel } from "./modal.types";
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
  bootError = "";
  resetToken = "";
  screen: "landing" | "auth" = "landing";
  authMode: "login" | "register" | "forgot" | "reset" = "login";
  authNotice = "";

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
  accountTab: "firm" | "team" | "plan" = "plan";
  report: Record<string, unknown> | null = null;
  reportFrom = "";
  reportTo = "";
  loading = false;
  dataError = "";
  reportLoading = false;
  reportError = "";

  modals: ModalSpec[] = [];
  confirm: ConfirmSpec | null = null;
  clientDrawer: Row | null = null;
  toasts: Toast[] = [];
  private toastSeq = 0;
  private toastTimer?: ReturnType<typeof setTimeout>;
  private reloadSeq = 0;
  private reportSeq = 0;
  private reportAbort?: AbortController;
  private running = new Set<string>();

  get modal(): ModalSpec | null {
    return this.modals[this.modals.length - 1] ?? null;
  }
  set modal(spec: ModalSpec | null) {
    if (spec) this.modals = [spec];
    else this.closeModal();
  }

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

  isBusy(key: string) {
    return this.running.has(key);
  }
  /** Impede duplo envio da mesma ação assíncrona. */
  async runOnce(key: string, fn: () => Promise<void>) {
    await this.exclusive(key, async () => {
      await this.guard(fn);
    });
  }
  async exclusive(key: string, fn: () => Promise<void>) {
    if (this.running.has(key)) return;
    this.running.add(key);
    try {
      await fn();
    } finally {
      this.running.delete(key);
    }
  }

  async boot() {
    const params = new URLSearchParams(location.search);
    this.resetToken = params.get("reset") ?? "";
    if (this.resetToken) {
      this.screen = "auth";
      this.authMode = "reset";
    }
    this.setLang(this.lang);
    this.booting = true;
    this.bootError = "";
    try {
      this.me = await api<Row>("/api/me");
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        this.me = null;
      } else {
        this.me = null;
        this.bootError = this.errorText(error);
        this.booting = false;
        return;
      }
      this.booting = false;
      return;
    }
    await this.reload();
    if (this.me) this.readHash();
    this.booting = false;
  }

  async retry() {
    if (!this.me) return this.boot();
    await this.reload();
  }

  async reload() {
    const seq = ++this.reloadSeq;
    this.loading = true;
    try {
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
      if (seq !== this.reloadSeq) return;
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
      this.dataError = "";
      await this.loadReport();
    } catch (error) {
      if (seq !== this.reloadSeq) return;
      if (this.handleAuthError(error)) return;
      this.dataError = this.errorText(error);
    } finally {
      if (seq === this.reloadSeq) this.loading = false;
    }
  }
  async loadReport() {
    const seq = ++this.reportSeq;
    this.reportAbort?.abort();
    const controller = new AbortController();
    this.reportAbort = controller;
    this.reportLoading = true;
    this.reportError = "";
    const q = new URLSearchParams();
    if (this.reportFrom) q.set("from", this.reportFrom);
    if (this.reportTo) q.set("to", this.reportTo);
    try {
      const out = await api<Record<string, unknown>>(
        `/api/report?${q}`,
        "GET",
        undefined,
        controller.signal,
      );
      if (seq !== this.reportSeq) return;
      this.report = out;
    } catch (error) {
      if (controller.signal.aborted || seq !== this.reportSeq) return;
      if (this.handleAuthError(error)) return;
      this.reportError = this.errorText(error);
    } finally {
      if (seq === this.reportSeq) this.reportLoading = false;
    }
  }
  async refreshMe() {
    try {
      this.me = await api<Row>("/api/me");
    } catch (error) {
      if (this.handleAuthError(error)) return;
      this.dataError = this.errorText(error);
    }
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
    document.getElementById("main")?.scrollTo({ top: 0 });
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
    this.authNotice = "";
  }
  /** Limite do plano atingido: único alerta de plano que o backend sustenta. */
  get planAlert(): boolean {
    const b = this.billing;
    const plan = b?.plans.find((p) => p.key === b.plan);
    return (
      !!b &&
      !!plan &&
      (b.usage.clients >= plan.maxClients || b.usage.users >= plan.maxUsers)
    );
  }
  openPlan() {
    this.accountTab = "plan";
    this.go("conta");
  }
  async logout() {
    await api("/api/auth/logout", "POST", {}).catch(() => undefined);
    this.clearSession();
    this.screen = "landing";
    this.view = "mesa";
    history.replaceState(null, "", location.pathname);
  }
  private clearSession() {
    this.reloadSeq++;
    this.reportSeq++;
    this.reportAbort?.abort();
    this.reportAbort = undefined;
    this.loading = false;
    this.reportLoading = false;
    this.me = null;
    this.modals = [];
    this.confirm = null;
    this.clientDrawer = null;
    this.moreOpen = false;
    this.clearToast();
    this.dataError = "";
    this.reportError = "";
    this.report = null;
  }
  /** Só 401 de sessão vencida leva ao login; falha de rede preserva o usuário. */
  expireSession() {
    this.clearSession();
    this.screen = "auth";
    this.authMode = "login";
    this.authNotice = this.t("auth.sessionExpired");
    history.replaceState(null, "", location.pathname);
  }
  private handleAuthError(error: unknown): boolean {
    if (error instanceof ApiError && error.status === 401) {
      this.expireSession();
      return true;
    }
    return false;
  }

  // ---------- avisos e diálogos ----------
  /** Um único toast visível: o novo substitui o anterior e cancela o timer. */
  notify(
    text: string,
    action?: Toast["action"],
    kind: boolean | ToastLevel = "ok",
  ) {
    const level: ToastLevel =
      typeof kind === "boolean" ? (kind ? "error" : "ok") : kind;
    this.clearToast();
    const toast: Toast = { id: ++this.toastSeq, text, level, action };
    this.toasts = [toast];
    this.toastTimer = setTimeout(
      () => this.dismiss(toast.id),
      action ? 8000 : 4500,
    );
  }
  private clearToast() {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = undefined;
  }
  dismiss(id: number) {
    if (this.toasts.some((t) => t.id === id)) {
      this.toasts = [];
      this.clearToast();
    }
  }
  runToast(t: Toast) {
    try {
      t.action?.run();
    } catch (error) {
      this.notify(this.errorText(error), undefined, "error");
      return;
    }
    this.dismiss(t.id);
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
      this.fail(error);
    }
  }
  fail(error: unknown) {
    if (this.handleAuthError(error)) return;
    this.notify(this.errorText(error), undefined, "error");
  }
  openModal(spec: ModalSpec) {
    this.modals = [...this.modals, spec];
  }
  closeModal(spec?: ModalSpec) {
    if (spec && this.modal !== spec) return;
    this.modals = this.modals.slice(0, -1);
  }
  ask(spec: ConfirmSpec) {
    this.confirm = spec;
  }
  closeConfirm() {
    this.confirm = null;
  }
}
