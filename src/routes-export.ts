import type { Hono } from "hono";
import type { Context } from "./context.js";
import { toCsv } from "./csv.js";
import { HttpError, todaySP } from "./util.js";

interface Dataset {
  headers: string[];
  sql: string;
}

const DATASETS: Record<string, Dataset> = {
  clientes: {
    headers: [
      "Cliente",
      "CNPJ/CPF",
      "Regime",
      "Segmento",
      "E-mail",
      "Telefone",
      "Ativo",
    ],
    sql: `SELECT name, document, regime, segment, email, phone, active FROM clients
          WHERE firm_id = ? ORDER BY name`,
  },
  obrigacoes: {
    headers: [
      "Cliente",
      "Obrigação",
      "Competência",
      "Vencimento",
      "Situação",
      "Entregue em",
      "Protocolo",
      "Valor (centavos)",
    ],
    sql: `SELECT cl.name AS client, o.name AS obligation, o.competence, o.due_date, o.status, o.delivered_at, o.protocol, o.amount_cents
          FROM obligations o JOIN clients cl ON cl.id = o.client_id
          WHERE o.firm_id = ? ORDER BY o.due_date, cl.name`,
  },
  tarefas: {
    headers: ["Tarefa", "Cliente", "Competência", "Prazo", "Situação"],
    sql: `SELECT t.title, COALESCE(cl.name,''), t.competence, t.due_date, t.status
          FROM tasks t LEFT JOIN clients cl ON cl.id = t.client_id
          WHERE t.firm_id = ? ORDER BY t.due_date`,
  },
  contratos: {
    headers: [
      "Cliente",
      "Valor mensal (centavos)",
      "Dia de vencimento",
      "Início",
      "Reajuste (%)",
      "Ativo",
    ],
    sql: `SELECT cl.name, fc.monthly_cents, fc.due_day, fc.started_at, fc.readjust_percent, fc.active
          FROM fee_contracts fc JOIN clients cl ON cl.id = fc.client_id
          WHERE fc.firm_id = ? ORDER BY cl.name`,
  },
  honorarios: {
    headers: [
      "Cliente",
      "Competência",
      "Vencimento",
      "Valor (centavos)",
      "Recebido (centavos)",
      "Cancelada em",
    ],
    sql: `SELECT cl.name, f.competence, f.due_date, f.amount_cents, f.paid_cents, f.canceled_at
          FROM fee_charges f JOIN clients cl ON cl.id = f.client_id
          WHERE f.firm_id = ? ORDER BY f.due_date, cl.name`,
  },
  recibos: {
    headers: [
      "Recibo",
      "Cliente",
      "Data",
      "Valor (centavos)",
      "Saldo (centavos)",
    ],
    sql: `SELECT p.number, cl.name, p.paid_on, p.amount_cents, p.balance_cents
          FROM fee_payments p JOIN clients cl ON cl.id = p.client_id
          WHERE p.firm_id = ? ORDER BY p.created_at`,
  },
  documentos: {
    headers: [
      "Cliente",
      "Competência",
      "Categoria",
      "Documento",
      "Enviado em",
      "Tamanho (bytes)",
    ],
    sql: `SELECT cl.name, d.competence, d.category, d.name, d.created_at, length(d.data)
          FROM documents d JOIN clients cl ON cl.id = d.client_id
          WHERE d.firm_id = ? ORDER BY d.created_at DESC, cl.name`,
  },
  certidoes: {
    headers: ["Cliente", "Tipo", "Número", "Emitida em", "Validade"],
    sql: `SELECT cl.name, ce.kind, ce.number, ce.issued_at, ce.expires_at
          FROM certidoes ce JOIN clients cl ON cl.id = ce.client_id
          WHERE ce.firm_id = ? ORDER BY ce.expires_at`,
  },
  certificados: {
    headers: ["Cliente", "Tipo", "Emissor", "Série", "Validade"],
    sql: `SELECT cl.name, ce.kind, ce.issuer, ce.serial, ce.expires_at
          FROM certificates ce JOIN clients cl ON cl.id = ce.client_id
          WHERE ce.firm_id = ? ORDER BY ce.expires_at`,
  },
};

const BACKUP_TABLES = [
  "clients",
  "certificates",
  "obligations",
  "tasks",
  "fee_contracts",
  "fee_charges",
  "fee_payments",
  "documents",
  "certidoes",
];

/** Exportação CSV por conjunto e backup JSON do escritório (sem senha nem sessão). */
export function registerExport(app: Hono, ctx: Context) {
  const { db, auth, now } = ctx;

  app.get("/api/export/backup", (c) => {
    const me = auth(c);
    const files = c.req.query("files") === "1";
    const tables: Record<string, unknown[]> = {};
    for (const table of BACKUP_TABLES) {
      const rows = db.all<Record<string, unknown>>(
        `SELECT * FROM ${table} WHERE firm_id = ?`,
        me.firmId,
      );
      tables[table] = files
        ? rows
        : rows.map((r) => {
            const { data: _data, ...rest } = r;
            void _data;
            return rest;
          });
    }
    tables["users"] = db.all(
      "SELECT id, name, email, role, active FROM users WHERE firm_id = ?",
      me.firmId,
    );
    const body = JSON.stringify(
      {
        app: "lelko",
        exportedAt: now().toISOString(),
        firm: db.get(
          "SELECT id, name, document, plan FROM firms WHERE id = ?",
          me.firmId,
        ),
        filesIncluded: files,
        tables,
      },
      null,
      2,
    );
    return new Response(body, {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="lelko-backup-${todaySP(now())}.json"`,
      },
    });
  });

  app.get("/api/export/:kind", (c) => {
    const me = auth(c);
    const set = DATASETS[c.req.param("kind")];
    if (!set) throw new HttpError(404, "Exportação desconhecida.");
    const rows = db
      .all<Record<string, string | number>>(set.sql, me.firmId)
      .map((r) => Object.values(r));
    return new Response(toCsv(set.headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="lelko-${c.req.param("kind")}-${todaySP(now())}.csv"`,
      },
    });
  });
}
