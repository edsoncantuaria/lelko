import type { Store } from "../core/store";
import { api } from "../core/api";
import { dateText } from "../core/format";
import { userOptions } from "../core/selectors";
import type { Task } from "../core/types";
import { clientField } from "./client-field";
import { commit, opts, str } from "./shared";

/** PUT da tarefa preservando os campos que não mudam. */
async function put(task: Task, patch: Record<string, unknown>) {
  await api(`/api/tasks/${task["id"]}`, "PUT", {
    clientId: str(task["clientId"]),
    title: task["title"],
    competence: str(task["competence"]),
    dueDate: task["dueDate"],
    status: task["status"],
    responsibleId: str(task["responsibleId"]),
    checklist: task.checklist,
    notes: str(task["notes"]),
    ...patch,
  });
}

export function openTask(s: Store, task?: Task, clientId = "") {
  const title = s.t(task ? "tk.edit" : "tk.new");
  s.openModal({
    title,
    submit: s.t("common.save"),
    fields: [
      { key: "title", label: s.t("tk.title"), type: "text", required: true },
      clientField(s, {
        placeholder: true,
        required: false,
        half: true,
      }),
      {
        key: "competence",
        label: s.t("common.competence"),
        type: "month",
        half: true,
      },
      {
        key: "dueDate",
        label: s.t("tk.due"),
        type: "date",
        half: true,
        required: true,
      },
      {
        key: "status",
        label: s.t("common.status"),
        type: "select",
        options: opts(s, "tkStatus", [
          "aberta",
          "em_andamento",
          "concluida",
          "cancelada",
        ]),
        half: true,
        more: true,
      },
      {
        key: "responsibleId",
        label: s.t("common.responsible"),
        type: "select",
        optionsFn: () => userOptions(s),
        half: true,
        more: true,
      },
      {
        key: "checklist",
        label: s.t("tk.checklist"),
        type: "checklist",
        more: true,
      },
      {
        key: "notes",
        label: s.t("common.notes"),
        type: "textarea",
        more: true,
      },
    ],
    values: {
      title: str(task?.["title"]),
      clientId: str(task?.["clientId"] ?? clientId),
      competence: str(task?.["competence"] || s.competence),
      dueDate: str(task?.["dueDate"]),
      status: str(task?.["status"] || "aberta"),
      responsibleId: str(task?.["responsibleId"]),
      checklist: JSON.stringify(task?.checklist ?? []),
      notes: str(task?.["notes"]),
    },
    run: (v) => {
      const payload = {
        ...v,
        checklist: JSON.parse(v["checklist"] || "[]") as unknown,
      };
      return commit(
        s,
        () =>
          task
            ? api(`/api/tasks/${task["id"]}`, "PUT", payload)
            : api("/api/tasks", "POST", payload),
        "tk.saved",
      );
    },
  });
}

export const completeTask = (s: Store, task: Task) =>
  s.runOnce(`task.complete:${task["id"]}`, async () => {
    await commit(s, () => put(task, { status: "concluida" }), "tk.completed");
  });
export const reopenTask = (s: Store, task: Task) =>
  s.runOnce(`task.reopen:${task["id"]}`, async () => {
    await commit(s, () => put(task, { status: "aberta" }), "tk.reopened");
  });

export function rescheduleTask(s: Store, task: Task) {
  s.openModal({
    title: s.t("tk.rescheduleTitle"),
    intro: `${str(task["title"])} · ${s.t("ob.currentDue", { date: dateText(s.lang, task["dueDate"]) })}`,
    submit: s.t("ob.reschedule"),
    fields: [
      { key: "dueDate", label: s.t("ob.newDue"), type: "date", required: true },
    ],
    values: { dueDate: str(task["dueDate"]) },
    run: (v) =>
      commit(s, () => put(task, { dueDate: v["dueDate"] }), "tk.rescheduled"),
  });
}

export function cancelTask(s: Store, task: Task) {
  s.ask({
    title: s.t("tk.cancelTitle"),
    body: s.t("tk.cancelBody", { name: str(task["title"]) }),
    confirm: s.t("tk.cancel"),
    danger: true,
    run: () =>
      commit(s, () => put(task, { status: "cancelada" }), "tk.canceled"),
  });
}

export function deleteTask(s: Store, task: Task) {
  s.ask({
    title: s.t("tk.deleteTitle"),
    body: s.t("tk.deleteBody", { name: str(task["title"]) }),
    confirm: s.t("common.delete"),
    danger: true,
    run: () =>
      commit(s, () => api(`/api/tasks/${task["id"]}`, "DELETE"), "tk.deleted"),
  });
}

/** Marca/desmarca um item do checklist e salva na hora; desfaz a marca se o servidor recusar. */
export async function toggleItem(s: Store, task: Task, index: number) {
  const item = task.checklist[index];
  if (!item) return;
  await s.exclusive(`task.item:${task["id"]}:${index}`, async () => {
    item.done = !item.done;
    try {
      await put(task, {});
    } catch (error) {
      item.done = !item.done;
      s.fail(error);
    }
  });
}
