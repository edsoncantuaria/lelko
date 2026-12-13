import type { Lang } from "./i18n";
import type { ChecklistItem, Field, Row } from "./types";

const todayIso = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });

export interface FormHost {
  lang: Lang;
  t: Record<string, string>;
  competence: string;
  modal: { kind: string; title: string; fields: Field[]; id: string } | null;
  form: Record<string, string>;
  checklist: ChecklistItem[];
  firm: Row;
  clientOptions(): { value: string; label: string }[];
  userOptions(): { value: string; label: string }[];
  regimeLabel(regime: unknown): string;
  stateLabel(state: unknown): string;
  moneyInput(cents: unknown): string;
  openModal(
    kind: string,
    title: string,
    fields: Field[],
    values: Record<string, string>,
    id?: string,
  ): void;
}

export function newClient(host: FormHost): void {
  host.openModal(
    "client",
    host.lang === "pt" ? "Eu cadastro um cliente" : host.t["clients"],
    [
      { key: "logo", label: "Logo do cliente", type: "photo" },
      { key: "name", label: "Razão social / nome", type: "text" },
      { key: "document", label: "CNPJ / CPF", type: "text" },
      {
        key: "regime",
        label: "Regime tributário",
        type: "picker",
        options: ["mei", "simples", "presumido", "real"].map((r) => ({
          value: r,
          label: host.regimeLabel(r),
        })),
      },
      { key: "segment", label: "Segmento", type: "text" },
      { key: "email", label: "E-mail do cliente", type: "text" },
      { key: "phone", label: "Telefone", type: "text" },
      {
        key: "contactPhoto",
        label: "Foto do responsável no cliente",
        type: "photo",
      },
      { key: "contactName", label: "Responsável no cliente", type: "text" },
      {
        key: "responsibleId",
        label: "Responsável no meu escritório",
        type: "picker",
        options: host.userOptions(),
      },
      { key: "notes", label: "Minhas observações", type: "textarea" },
    ],
    { regime: "simples", responsibleId: "", logo: "", contactPhoto: "" },
  );
}
export function editClient(host: FormHost, client: Row): void {
  newClient(host);
  if (host.modal) host.modal.id = String(client["id"]);
  host.form = {
    logo: String(client["logo"] ?? ""),
    name: String(client["name"] ?? ""),
    document: String(client["document"] ?? ""),
    regime: String(client["regime"] ?? "simples"),
    segment: String(client["segment"] ?? ""),
    email: String(client["email"] ?? ""),
    phone: String(client["phone"] ?? ""),
    contactPhoto: String(client["contactPhoto"] ?? ""),
    contactName: String(client["contactName"] ?? ""),
    responsibleId: String(client["responsibleId"] ?? ""),
    notes: String(client["notes"] ?? ""),
  };
}
export function newCertificate(host: FormHost): void {
  host.openModal(
    "certificate",
    "Eu registro um certificado digital",
    [
      {
        key: "clientId",
        label: "Cliente",
        type: "picker",
        options: host.clientOptions(),
      },
      {
        key: "kind",
        label: "Tipo",
        type: "picker",
        options: ["A1", "A3", "e-CNPJ", "e-CPF", "outro"].map((k) => ({
          value: k,
          label: k,
        })),
      },
      { key: "issuer", label: "Autoridade certificadora", type: "text" },
      { key: "serial", label: "Número de série", type: "text" },
      { key: "holder", label: "Titular", type: "text" },
      { key: "issuedAt", label: "Emitido em (AAAA-MM-DD)", type: "date" },
      { key: "expiresAt", label: "Vence em (AAAA-MM-DD)", type: "date" },
      { key: "notes", label: "Minhas observações", type: "textarea" },
    ],
    { clientId: host.clientOptions()[0]?.value ?? "", kind: "A1" },
  );
}
export function editObligation(host: FormHost, obligation: Row): void {
  host.openModal(
    "obligation",
    `${obligation["code"]} — ${obligation["clientName"]}`,
    [
      {
        key: "status",
        label: "Situação",
        type: "picker",
        options: ["pendente", "em_andamento", "entregue", "dispensada"].map(
          (s) => ({
            value: s,
            label: host.stateLabel(s),
          }),
        ),
      },
      {
        key: "responsibleId",
        label: "Responsável",
        type: "picker",
        options: host.userOptions(),
      },
      { key: "deliveredAt", label: "Entregue em (AAAA-MM-DD)", type: "date" },
      { key: "protocol", label: "Protocolo / recibo", type: "text" },
      { key: "amount", label: "Valor da guia (R$)", type: "money" },
      { key: "notes", label: "Minhas observações", type: "textarea" },
    ],
    {
      status: String(obligation["status"]),
      responsibleId: String(obligation["responsibleId"] ?? ""),
      deliveredAt: String(obligation["deliveredAt"] ?? ""),
      protocol: String(obligation["protocol"] ?? ""),
      amount: host.moneyInput(obligation["amountCents"]),
      notes: String(obligation["notes"] ?? ""),
    },
    String(obligation["id"]),
  );
}
export function newObligation(host: FormHost): void {
  host.openModal(
    "obligation-new",
    "Eu lanço uma obrigação avulsa",
    [
      {
        key: "clientId",
        label: "Cliente",
        type: "picker",
        options: host.clientOptions(),
      },
      { key: "code", label: "Código (ex.: ISS)", type: "text" },
      { key: "name", label: "Nome da obrigação", type: "text" },
      { key: "competence", label: "Competência (AAAA-MM)", type: "text" },
      { key: "dueDate", label: "Vence em (AAAA-MM-DD)", type: "date" },
      {
        key: "responsibleId",
        label: "Responsável",
        type: "picker",
        options: host.userOptions(),
      },
      { key: "amount", label: "Valor da guia (R$)", type: "money" },
      { key: "notes", label: "Minhas observações", type: "textarea" },
    ],
    {
      clientId: host.clientOptions()[0]?.value ?? "",
      competence: host.competence,
      responsibleId: "",
      amount: "0,00",
    },
  );
}
export function newTask(
  host: FormHost,
  task?: Row & { checklist: ChecklistItem[] },
): void {
  host.checklist = task ? task.checklist.map((i) => ({ ...i })) : [];
  host.openModal(
    "task",
    task ? "Eu edito minha tarefa" : "Eu crio uma tarefa",
    [
      { key: "title", label: "Minha tarefa", type: "text" },
      {
        key: "clientId",
        label: "Cliente",
        type: "picker",
        options: [{ value: "", label: "—" }, ...host.clientOptions()],
      },
      { key: "competence", label: "Competência (AAAA-MM)", type: "text" },
      { key: "dueDate", label: "Prazo (AAAA-MM-DD)", type: "date" },
      {
        key: "status",
        label: "Situação",
        type: "picker",
        options: ["aberta", "em_andamento", "concluida"].map((s) => ({
          value: s,
          label: host.stateLabel(s),
        })),
      },
      {
        key: "responsibleId",
        label: "Responsável",
        type: "picker",
        options: host.userOptions(),
      },
      { key: "notes", label: "Minhas observações", type: "textarea" },
    ],
    {
      title: String(task?.["title"] ?? ""),
      clientId: String(task?.["clientId"] ?? ""),
      competence: String(task?.["competence"] ?? host.competence),
      dueDate: String(task?.["dueDate"] ?? todayIso()),
      status: String(task?.["status"] ?? "aberta"),
      responsibleId: String(task?.["responsibleId"] ?? ""),
      notes: String(task?.["notes"] ?? ""),
    },
    task ? String(task["id"]) : "",
  );
}
export function newDocument(host: FormHost): void {
  host.openModal(
    "document",
    "Eu guardo um documento",
    [
      {
        key: "clientId",
        label: "Cliente",
        type: "picker",
        options: host.clientOptions(),
      },
      { key: "competence", label: "Competência (AAAA-MM)", type: "text" },
      {
        key: "category",
        label: "Categoria",
        type: "picker",
        options: [
          "fiscal",
          "contabil",
          "folha",
          "societario",
          "certidao",
          "outros",
        ].map((c) => ({
          value: c,
          label: c,
        })),
      },
      { key: "name", label: "Nome do documento", type: "text" },
      {
        key: "data",
        label: "Arquivo (PDF ou imagem, até 2 MB)",
        type: "file",
      },
    ],
    {
      clientId: host.clientOptions()[0]?.value ?? "",
      competence: host.competence,
      category: "fiscal",
      name: "",
      data: "",
    },
  );
}
export function newCertidao(host: FormHost): void {
  host.openModal(
    "certidao",
    "Eu registro uma certidão negativa",
    [
      {
        key: "clientId",
        label: "Cliente",
        type: "picker",
        options: host.clientOptions(),
      },
      {
        key: "kind",
        label: "Tipo de certidão",
        type: "picker",
        options: [
          "federal",
          "estadual",
          "municipal",
          "fgts",
          "trabalhista",
          "falencia",
        ].map((k) => ({ value: k, label: k })),
      },
      { key: "number", label: "Número / código de controle", type: "text" },
      { key: "issuedAt", label: "Emitida em (AAAA-MM-DD)", type: "date" },
      { key: "expiresAt", label: "Vence em (AAAA-MM-DD)", type: "date" },
      { key: "data", label: "Arquivo da certidão (opcional)", type: "file" },
    ],
    {
      clientId: host.clientOptions()[0]?.value ?? "",
      kind: "federal",
      data: "",
      dataName: "",
    },
  );
}
export function newContract(host: FormHost, contract?: Row): void {
  host.openModal(
    "contract",
    "Meu contrato de honorários",
    [
      {
        key: "clientId",
        label: "Cliente",
        type: "picker",
        options: host.clientOptions(),
      },
      { key: "amount", label: "Honorário mensal (R$)", type: "money" },
      { key: "dueDay", label: "Dia do vencimento (1–28)", type: "number" },
      {
        key: "startedAt",
        label: "Início do contrato (AAAA-MM-DD)",
        type: "date",
      },
      {
        key: "readjustPercent",
        label: "Reajuste previsto (%)",
        type: "number",
      },
      {
        key: "readjustAt",
        label: "Data do reajuste (AAAA-MM-DD)",
        type: "date",
      },
    ],
    {
      clientId: String(
        contract?.["clientId"] ?? host.clientOptions()[0]?.value ?? "",
      ),
      amount: host.moneyInput(contract?.["monthlyCents"] ?? 0),
      dueDay: String(contract?.["dueDay"] ?? 10),
      startedAt: String(contract?.["startedAt"] ?? ""),
      readjustPercent: String(contract?.["readjustPercent"] ?? 0),
      readjustAt: String(contract?.["readjustAt"] ?? ""),
    },
  );
}
export function readjustContract(host: FormHost, contract: Row): void {
  host.openModal(
    "readjust",
    `Eu reajusto os honorários de ${contract["clientName"]}`,
    [{ key: "percent", label: "Percentual de reajuste (%)", type: "number" }],
    { percent: String(contract["readjustPercent"] ?? 0) },
    String(contract["id"]),
  );
}
export function payFee(host: FormHost, charge: Row): void {
  host.openModal(
    "pay-fee",
    `Eu recebo de ${charge["clientName"]}`,
    [{ key: "amount", label: "Quanto eu recebi agora (R$)", type: "money" }],
    { amount: host.moneyInput(charge["balanceCents"]) },
    String(charge["id"]),
  );
}
export function newUser(host: FormHost): void {
  host.openModal(
    "user",
    host.t["addUser"],
    [
      { key: "photo", label: "Foto da pessoa", type: "photo" },
      { key: "name", label: "Nome", type: "text" },
      { key: "email", label: "E-mail de acesso", type: "text" },
      { key: "password", label: "Senha inicial", type: "password" },
      {
        key: "role",
        label: "Função",
        type: "picker",
        options: ["socio", "contador", "fiscal", "folha", "assistente"].map(
          (r) => ({
            value: r,
            label: r,
          }),
        ),
      },
    ],
    { role: "contador", photo: "" },
  );
}
export function editUser(host: FormHost, user: Row): void {
  host.openModal(
    "user-edit",
    "Eu edito a pessoa da minha equipe",
    [
      { key: "photo", label: "Foto da pessoa", type: "photo" },
      { key: "name", label: "Nome", type: "text" },
      {
        key: "role",
        label: "Função",
        type: "picker",
        options: ["socio", "contador", "fiscal", "folha", "assistente"].map(
          (r) => ({
            value: r,
            label: r,
          }),
        ),
      },
      {
        key: "active",
        label: "Acesso",
        type: "picker",
        options: [
          { value: "1", label: "ativo" },
          { value: "0", label: "desativado" },
        ],
      },
    ],
    {
      photo: String(user["photo"] ?? ""),
      name: String(user["name"] ?? ""),
      role: String(user["role"] ?? "contador"),
      active: user["active"] ? "1" : "0",
    },
    String(user["id"]),
  );
}
export function editFirm(host: FormHost): void {
  host.openModal(
    "firm",
    host.t["editFirm"],
    [
      { key: "logo", label: "Logo do meu escritório", type: "photo" },
      { key: "name", label: "Nome do escritório", type: "text" },
      { key: "document", label: "CNPJ", type: "text" },
    ],
    {
      logo: String(host.firm["logo"] ?? ""),
      name: String(host.firm["name"] ?? ""),
      document: String(host.firm["document"] ?? ""),
    },
  );
}
