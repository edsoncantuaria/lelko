import type { App } from "./app";
import type { ChecklistItem, Row } from "./types";

export async function generateObligations(host: App): Promise<void> {
  await host.guard(async () => {
    const out = (await host.api("/api/obligations/generate", "POST", {
      competence: host.competence,
    })) as { created: number };
    await host.reloadAll();
    host.showToast(
      host.lang === "pt"
        ? `Eu gerei ${out.created} obrigações para ${host.competenceLabel(host.competence)}.`
        : `${out.created}`,
    );
  });
}
export async function generateFees(host: App): Promise<void> {
  await host.guard(async () => {
    const out = (await host.api("/api/fees/generate", "POST", {
      competence: host.competence,
    })) as { created: number };
    await host.reloadAll();
    host.showToast(
      host.lang === "pt"
        ? `Eu gerei ${out.created} cobranças de honorários.`
        : `${out.created}`,
    );
  });
}
export async function sendReminders(host: App): Promise<void> {
  await host.guard(async () => {
    const out = (await host.api("/api/reminders/send", "POST", {})) as {
      sent: number;
      obligations: number;
    };
    host.showToast(
      host.lang === "pt"
        ? `Eu enviei o lembrete para ${out.sent} pessoas (${out.obligations} vencimentos).`
        : "OK",
    );
  });
}
export async function toggleTaskItem(
  host: App,
  task: Row & { checklist: ChecklistItem[] },
  index: number,
): Promise<void> {
  task.checklist[index].done = !task.checklist[index].done;
  await host.guard(async () => {
    await host.api(`/api/tasks/${task["id"]}`, "PUT", {
      clientId: task["clientId"],
      title: task["title"],
      competence: task["competence"],
      dueDate: task["dueDate"],
      status: task["status"],
      responsibleId: task["responsibleId"],
      checklist: task.checklist,
      notes: task["notes"],
    });
  });
}
export async function download(
  host: App,
  kind: "documents" | "certidoes",
  row: Row,
): Promise<void> {
  await host.guard(async () => {
    const out = (await host.api(`/api/${kind}/${row["id"]}/download`)) as {
      name: string;
      data: string;
    };
    const link = document.createElement("a");
    link.href = out.data;
    link.download = out.name || "documento";
    link.click();
  });
}
export function confirmDelete(host: App, title: string, path: string): void {
  host.confirmState = {
    title,
    action: async () => {
      await host.api(path, "DELETE");
      await host.reloadAll();
    },
  };
}
export async function runConfirm(host: App): Promise<void> {
  const state = host.confirmState;
  host.confirmState = null;
  if (state) await host.guard(state.action);
}
