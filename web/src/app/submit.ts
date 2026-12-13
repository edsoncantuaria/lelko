import type { App } from "./app";
import type { Row } from "./types";

export async function submitModal(host: App): Promise<void> {
  const modal = host.modal;
  if (!modal) return;
  const f = host.form;
  await host.guard(async () => {
    switch (modal.kind) {
      case "client": {
        const payload = { ...f };
        if (modal.id)
          await host.api(`/api/clients/${modal.id}`, "PUT", payload);
        else await host.api("/api/clients", "POST", payload);
        break;
      }
      case "certificate":
        await host.api("/api/certificates", "POST", f);
        break;
      case "obligation":
        await host.api(`/api/obligations/${modal.id}`, "PUT", {
          status: f["status"],
          responsibleId: f["responsibleId"],
          deliveredAt: f["deliveredAt"],
          protocol: f["protocol"],
          amountCents: host.parseMoney(f["amount"] ?? "0"),
          notes: f["notes"],
        });
        break;
      case "obligation-new":
        await host.api("/api/obligations", "POST", {
          clientId: f["clientId"],
          code: f["code"],
          name: f["name"],
          competence: f["competence"],
          dueDate: f["dueDate"],
          responsibleId: f["responsibleId"],
          amountCents: host.parseMoney(f["amount"] ?? "0"),
          notes: f["notes"],
        });
        break;
      case "task": {
        const payload = { ...f, checklist: host.checklist };
        if (modal.id) await host.api(`/api/tasks/${modal.id}`, "PUT", payload);
        else await host.api("/api/tasks", "POST", payload);
        break;
      }
      case "document":
        await host.api("/api/documents", "POST", {
          clientId: f["clientId"],
          competence: f["competence"],
          category: f["category"],
          name: f["name"],
          data: f["data"],
        });
        break;
      case "certidao":
        await host.api("/api/certidoes", "POST", {
          clientId: f["clientId"],
          kind: f["kind"],
          number: f["number"],
          issuedAt: f["issuedAt"],
          expiresAt: f["expiresAt"],
          data: f["data"],
          dataName: f["dataName"] ?? "",
        });
        break;
      case "contract":
        await host.api("/api/fees/contracts", "POST", {
          clientId: f["clientId"],
          monthlyCents: host.parseMoney(f["amount"] ?? "0"),
          dueDay: Number(f["dueDay"] || 10),
          startedAt: f["startedAt"],
          readjustPercent: Number(f["readjustPercent"] || 0),
          readjustAt: f["readjustAt"],
        });
        break;
      case "readjust":
        await host.api(`/api/fees/contracts/${modal.id}/readjust`, "POST", {
          percent: Number(f["percent"] || 0),
        });
        break;
      case "pay-fee":
        await host.api(`/api/fees/charges/${modal.id}/pay`, "POST", {
          amountCents: host.parseMoney(f["amount"] ?? "0"),
        });
        break;
      case "user":
        await host.api("/api/team", "POST", f);
        break;
      case "user-edit":
        await host.api(`/api/team/${modal.id}`, "PUT", {
          name: f["name"],
          role: f["role"],
          photo: f["photo"],
          active: f["active"] === "1",
        });
        break;
      case "firm":
        await host.api("/api/firm", "PUT", f);
        host.me = await host.api("/api/me");
        break;
    }
    host.modal = null;
    await host.reloadAll();
    host.showToast(host.lang === "pt" ? "Eu salvei." : "OK");
  });
}

export async function createBillingCharge(host: App): Promise<void> {
  await host.guard(async () => {
    const out = (await host.api("/api/billing/charge", "POST", {
      plan: host.billingForm.plan,
      provider: host.billingForm.provider,
      amountCents: host.parseMoney(host.billingForm.amount),
      installments: Number(host.billingForm.installments),
    })) as { charge: Row };
    host.lastCharge = out.charge;
    await host.reloadAll();
  });
}
