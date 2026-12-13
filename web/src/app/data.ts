import type { App } from "./app";
import type { ChecklistItem, Row } from "./types";

export async function reloadAll(host: App): Promise<void> {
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
    host.api("/api/clients") as Promise<{ clients: Row[] }>,
    host.api("/api/obligations") as Promise<{ obligations: Row[] }>,
    host.api("/api/tasks") as Promise<{
      tasks: (Row & { checklist: ChecklistItem[] })[];
    }>,
    host.api("/api/documents") as Promise<{ documents: Row[] }>,
    host.api("/api/fees") as Promise<{ contracts: Row[]; charges: Row[] }>,
    host.api("/api/certidoes") as Promise<{ certidoes: Row[] }>,
    host.api("/api/certificates") as Promise<{ certificates: Row[] }>,
    host.api("/api/team") as Promise<{ users: Row[]; firm: Row }>,
    host.api("/api/billing") as Promise<App["billing"]>,
  ]);
  host.clients = clients.clients;
  host.obligations = obligations.obligations;
  host.tasks = tasks.tasks;
  host.documents = documents.documents;
  host.contracts = fees.contracts;
  host.feeCharges = fees.charges;
  host.certidoes = certidoes.certidoes;
  host.certificates = certificates.certificates;
  host.users = team.users;
  host.firm = team.firm;
  host.billing = billing;
  await loadReport(host);
}
export async function loadReport(host: App): Promise<void> {
  const q = new URLSearchParams();
  if (host.reportFrom) q.set("from", host.reportFrom);
  if (host.reportTo) q.set("to", host.reportTo);
  host.report = (await host.api(`/api/report?${q}`)) as Record<string, unknown>;
}
