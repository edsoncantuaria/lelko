import type { Hono } from "hono";
import { z } from "zod";
import { dateStr, isoDate, money, str, type Context } from "./context.js";
import {
  CERTIDAO_KINDS,
  DOC_CATEGORIES,
  OBLIGATION_STATUSES,
  TASK_STATUSES,
  daysUntil,
  dueDateFor,
  obligationState,
  parseCompetence,
  templatesFor,
  validityState,
} from "./domain.js";
import { HttpError, id, nowIso, todaySP, validateAttachment } from "./util.js";

export function registerObrigacoes(app: Hono, ctx: Context) {
  const { db, auth, body, param, own, now } = ctx;
  const today = () => todaySP(now());

  const obligationRows = (firmId: string, competence: string) => {
    const rows = db.all<
      Record<string, unknown> & {
        status: string;
        dueDate: string;
        deliveredAt: string;
      }
    >(
      `SELECT o.id, o.client_id AS clientId, o.code, o.name, o.competence, o.due_date AS dueDate,
       o.status, o.responsible_id AS responsibleId, o.delivered_at AS deliveredAt,
       o.protocol, o.amount_cents AS amountCents, o.notes,
       cl.name AS clientName, cl.logo AS clientLogo, cl.regime,
       COALESCE(u.name,'') AS responsibleName
       FROM obligations o JOIN clients cl ON cl.id = o.client_id
       LEFT JOIN users u ON u.id = o.responsible_id
       WHERE o.firm_id = ? AND (? = '' OR o.competence = ?)
       ORDER BY o.due_date, cl.name, o.code`,
      firmId,
      competence,
      competence,
    );
    return rows.map((r) => ({
      ...r,
      state: obligationState(r.status, r.dueDate, r.deliveredAt, today()),
    }));
  };

  app.get("/api/obligations", (c) => {
    const me = auth(c);
    return c.json({
      obligations: obligationRows(me.firmId, c.req.query("competence") ?? ""),
    });
  });

  /** Gera as obrigações da competência para os clientes ativos, pelo regime.
   *  Idempotente: o que já existe não duplica nem sobrescreve entrega. */
  app.post("/api/obligations/generate", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({ competence: z.string().min(7).max(7) }),
    );
    parseCompetence(input.competence);
    const clients = db.all<{
      id: string;
      regime: string;
      responsibleId: string;
    }>(
      "SELECT id, regime, responsible_id AS responsibleId FROM clients WHERE firm_id = ? AND active = 1",
      me.firmId,
    );
    let created = 0;
    db.tx(() => {
      for (const client of clients) {
        for (const template of templatesFor(client.regime, input.competence)) {
          const exists = db.get(
            "SELECT id FROM obligations WHERE client_id = ? AND code = ? AND competence = ?",
            client.id,
            template.code,
            input.competence,
          );
          if (exists) continue;
          db.run(
            `INSERT INTO obligations (id, firm_id, client_id, code, name, competence, due_date,
             responsible_id, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
            id("obr"),
            me.firmId,
            client.id,
            template.code,
            template.name,
            input.competence,
            dueDateFor(template, input.competence),
            client.responsibleId,
            nowIso(),
          );
          created++;
        }
      }
    });
    return c.json({
      created,
      obligations: obligationRows(me.firmId, input.competence),
    });
  });

  app.post("/api/obligations", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        code: z.string().trim().min(1).max(40),
        name: z.string().trim().min(2).max(160),
        competence: z.string().min(7).max(7),
        dueDate: isoDate,
        responsibleId: str(60),
        amountCents: money.default(0),
        notes: str(400),
      }),
    );
    parseCompetence(input.competence);
    own("clients", input.clientId, me.firmId);
    if (input.responsibleId) own("users", input.responsibleId, me.firmId);
    if (
      db.get(
        "SELECT id FROM obligations WHERE client_id=? AND code=? AND competence=?",
        input.clientId,
        input.code,
        input.competence,
      )
    )
      throw new HttpError(
        409,
        "Essa obrigação já existe para esse cliente nessa competência.",
      );
    const obligationId = id("obr");
    db.run(
      `INSERT INTO obligations (id, firm_id, client_id, code, name, competence, due_date,
       responsible_id, amount_cents, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      obligationId,
      me.firmId,
      input.clientId,
      input.code,
      input.name,
      input.competence,
      input.dueDate,
      input.responsibleId,
      input.amountCents,
      input.notes,
      nowIso(),
    );
    return c.json({ id: obligationId }, 201);
  });

  app.put("/api/obligations/:id", async (c) => {
    const me = auth(c);
    own("obligations", param(c), me.firmId);
    const input = await body(
      c,
      z.object({
        status: z.enum(OBLIGATION_STATUSES),
        responsibleId: str(60),
        protocol: str(120),
        amountCents: money.default(0),
        notes: str(400),
        deliveredAt: dateStr,
        dueDate: dateStr,
      }),
    );
    if (input.responsibleId) own("users", input.responsibleId, me.firmId);
    if (input.status === "entregue" && !input.protocol)
      throw new HttpError(400, "Informe o protocolo para registrar a entrega.");
    const current = db.get<{ dueDate: string }>(
      "SELECT due_date AS dueDate FROM obligations WHERE id = ?",
      param(c),
    )!;
    const deliveredAt =
      input.status === "entregue"
        ? input.deliveredAt || today()
        : input.deliveredAt;
    db.run(
      `UPDATE obligations SET due_date=?, status=?, responsible_id=?, protocol=?, amount_cents=?,
       notes=?, delivered_at=? WHERE id=?`,
      input.dueDate || current.dueDate,
      input.status,
      input.responsibleId,
      input.protocol,
      input.amountCents,
      input.notes,
      deliveredAt,
      param(c),
    );
    return c.json({ ok: true });
  });

  app.delete("/api/obligations/:id", (c) => {
    const me = auth(c);
    own("obligations", param(c), me.firmId);
    db.run("DELETE FROM obligations WHERE id = ?", param(c));
    return c.json({ ok: true });
  });

  // ---------- Tarefas por competência com checklist ----------
  app.get("/api/tasks", (c) => {
    const me = auth(c);
    const competence = c.req.query("competence") ?? "";
    const rows = db.all<
      Record<string, unknown> & {
        checklist: string;
        dueDate: string;
        status: string;
      }
    >(
      `SELECT t.id, t.client_id AS clientId, t.title, t.competence, t.due_date AS dueDate,
       t.status, t.responsible_id AS responsibleId, t.checklist, t.notes,
       COALESCE(cl.name,'') AS clientName, COALESCE(cl.logo,'') AS clientLogo,
       COALESCE(u.name,'') AS responsibleName
       FROM tasks t LEFT JOIN clients cl ON cl.id = t.client_id
       LEFT JOIN users u ON u.id = t.responsible_id
       WHERE t.firm_id = ? AND (? = '' OR t.competence = ?)
       ORDER BY t.status IN ('concluida','cancelada'), t.due_date, t.title`,
      me.firmId,
      competence,
      competence,
    );
    return c.json({
      tasks: rows.map((r) => ({
        ...r,
        checklist: JSON.parse(r.checklist || "[]") as {
          label: string;
          done: boolean;
        }[],
        late:
          !["concluida", "cancelada"].includes(r.status) && r.dueDate < today(),
      })),
    });
  });

  const taskSchema = z.object({
    clientId: str(60),
    title: z.string().trim().min(2).max(200),
    competence: z.string().max(7).default(""),
    dueDate: isoDate,
    status: z.enum(TASK_STATUSES).default("aberta"),
    responsibleId: str(60),
    checklist: z
      .array(
        z.object({
          label: z.string().trim().min(1).max(200),
          done: z.boolean(),
        }),
      )
      .max(50)
      .default([]),
    notes: str(600),
  });

  app.post("/api/tasks", async (c) => {
    const me = auth(c);
    const input = await body(c, taskSchema);
    if (input.competence) parseCompetence(input.competence);
    if (input.clientId) own("clients", input.clientId, me.firmId);
    if (input.responsibleId) own("users", input.responsibleId, me.firmId);
    const taskId = id("tar");
    db.run(
      `INSERT INTO tasks (id, firm_id, client_id, title, competence, due_date, status,
       responsible_id, checklist, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      taskId,
      me.firmId,
      input.clientId,
      input.title,
      input.competence,
      input.dueDate,
      input.status,
      input.responsibleId,
      JSON.stringify(input.checklist),
      input.notes,
      nowIso(),
    );
    return c.json({ id: taskId }, 201);
  });

  app.put("/api/tasks/:id", async (c) => {
    const me = auth(c);
    own("tasks", param(c), me.firmId);
    const input = await body(c, taskSchema);
    if (input.competence) parseCompetence(input.competence);
    if (input.clientId) own("clients", input.clientId, me.firmId);
    if (input.responsibleId) own("users", input.responsibleId, me.firmId);
    db.run(
      `UPDATE tasks SET client_id=?, title=?, competence=?, due_date=?, status=?,
       responsible_id=?, checklist=?, notes=? WHERE id=?`,
      input.clientId,
      input.title,
      input.competence,
      input.dueDate,
      input.status,
      input.responsibleId,
      JSON.stringify(input.checklist),
      input.notes,
      param(c),
    );
    return c.json({ ok: true });
  });

  app.delete("/api/tasks/:id", (c) => {
    const me = auth(c);
    own("tasks", param(c), me.firmId);
    db.run("DELETE FROM tasks WHERE id = ?", param(c));
    return c.json({ ok: true });
  });

  // ---------- Documentos por cliente e competência ----------
  app.get("/api/documents", (c) => {
    const me = auth(c);
    const q = (c.req.query("q") ?? "").toLowerCase();
    const clientId = c.req.query("clientId") ?? "";
    const competence = c.req.query("competence") ?? "";
    const rows = db.all<
      Record<string, unknown> & { name: string; category: string }
    >(
      `SELECT d.id, d.client_id AS clientId, d.competence, d.category, d.name,
       length(d.data) AS dataSize, d.created_at AS createdAt,
       cl.name AS clientName, cl.logo AS clientLogo
       FROM documents d JOIN clients cl ON cl.id = d.client_id
       WHERE d.firm_id = ? AND (? = '' OR d.client_id = ?) AND (? = '' OR d.competence = ?)
       ORDER BY d.created_at DESC`,
      me.firmId,
      clientId,
      clientId,
      competence,
      competence,
    );
    return c.json({
      documents: q
        ? rows.filter(
            (r) =>
              r.name.toLowerCase().includes(q) ||
              r.category.toLowerCase().includes(q),
          )
        : rows,
    });
  });

  app.post("/api/documents", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        competence: z.string().max(7).default(""),
        category: z.enum(DOC_CATEGORIES).default("outros"),
        name: z.string().trim().min(1).max(240),
        data: z.string().max(2_900_000),
      }),
    );
    if (input.competence) parseCompetence(input.competence);
    own("clients", input.clientId, me.firmId);
    validateAttachment(input.data, input.name);
    if (!input.data)
      throw new HttpError(400, "Informe o arquivo do documento.");
    const documentId = id("doc");
    db.run(
      `INSERT INTO documents (id, firm_id, client_id, competence, category, name, data, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      documentId,
      me.firmId,
      input.clientId,
      input.competence,
      input.category,
      input.name,
      input.data,
      nowIso(),
    );
    return c.json({ id: documentId }, 201);
  });

  app.put("/api/documents/:id", async (c) => {
    const me = auth(c);
    own("documents", param(c), me.firmId);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        competence: z.string().max(7).default(""),
        category: z.enum(DOC_CATEGORIES).default("outros"),
        name: z.string().trim().min(1).max(240),
        data: z.string().max(2_900_000).default(""),
      }),
    );
    if (input.competence) parseCompetence(input.competence);
    own("clients", input.clientId, me.firmId);
    if (input.data) validateAttachment(input.data, input.name);
    if (input.data)
      db.run(
        `UPDATE documents SET client_id=?, competence=?, category=?, name=?, data=? WHERE id=?`,
        input.clientId,
        input.competence,
        input.category,
        input.name,
        input.data,
        param(c),
      );
    else
      db.run(
        `UPDATE documents SET client_id=?, competence=?, category=?, name=? WHERE id=?`,
        input.clientId,
        input.competence,
        input.category,
        input.name,
        param(c),
      );
    return c.json({ ok: true });
  });

  app.get("/api/documents/:id/download", (c) => {
    const me = auth(c);
    const row = db.get<{ name: string; data: string }>(
      "SELECT name, data FROM documents WHERE id = ? AND firm_id = ?",
      param(c),
      me.firmId,
    );
    if (!row) throw new HttpError(404, "Documento não encontrado.");
    return c.json(row);
  });

  app.delete("/api/documents/:id", (c) => {
    const me = auth(c);
    own("documents", param(c), me.firmId);
    db.run("DELETE FROM documents WHERE id = ?", param(c));
    return c.json({ ok: true });
  });

  // ---------- Certidões negativas ----------
  app.get("/api/certidoes", (c) => {
    const me = auth(c);
    const rows = db.all<Record<string, unknown> & { expiresAt: string }>(
      `SELECT ce.id, ce.client_id AS clientId, ce.kind, ce.number,
       ce.issued_at AS issuedAt, ce.expires_at AS expiresAt, ce.data_name AS dataName,
       length(ce.data) AS dataSize, cl.name AS clientName, cl.logo AS clientLogo
       FROM certidoes ce JOIN clients cl ON cl.id = ce.client_id
       WHERE ce.firm_id = ? ORDER BY ce.expires_at`,
      me.firmId,
    );
    return c.json({
      certidoes: rows.map((r) => ({
        ...r,
        daysLeft: daysUntil(r.expiresAt, today()),
        state: validityState(r.expiresAt, today()),
      })),
    });
  });

  app.post("/api/certidoes", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        kind: z.enum(CERTIDAO_KINDS),
        number: str(80),
        issuedAt: dateStr,
        expiresAt: isoDate,
        data: z.string().max(2_900_000).default(""),
        dataName: str(240),
      }),
    );
    own("clients", input.clientId, me.firmId);
    validateAttachment(input.data, input.dataName);
    if (input.issuedAt && input.expiresAt < input.issuedAt)
      throw new HttpError(
        400,
        "A validade da certidão precisa ser depois da emissão.",
      );
    const certidaoId = id("ctd");
    db.run(
      `INSERT INTO certidoes (id, firm_id, client_id, kind, number, issued_at, expires_at,
       data, data_name, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
      certidaoId,
      me.firmId,
      input.clientId,
      input.kind,
      input.number,
      input.issuedAt,
      input.expiresAt,
      input.data,
      input.dataName,
      nowIso(),
    );
    return c.json({ id: certidaoId }, 201);
  });

  app.put("/api/certidoes/:id", async (c) => {
    const me = auth(c);
    own("certidoes", param(c), me.firmId);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        kind: z.enum(CERTIDAO_KINDS),
        number: str(80),
        issuedAt: dateStr,
        expiresAt: isoDate,
        data: z.string().max(2_900_000).default(""),
        dataName: str(240),
      }),
    );
    own("clients", input.clientId, me.firmId);
    if (input.issuedAt && input.expiresAt < input.issuedAt)
      throw new HttpError(
        400,
        "A validade da certidão precisa ser depois da emissão.",
      );
    if (input.data) {
      validateAttachment(input.data, input.dataName);
      db.run(
        `UPDATE certidoes SET client_id=?, kind=?, number=?, issued_at=?, expires_at=?,
         data=?, data_name=? WHERE id=?`,
        input.clientId,
        input.kind,
        input.number,
        input.issuedAt,
        input.expiresAt,
        input.data,
        input.dataName,
        param(c),
      );
    } else
      db.run(
        `UPDATE certidoes SET client_id=?, kind=?, number=?, issued_at=?, expires_at=?
         WHERE id=?`,
        input.clientId,
        input.kind,
        input.number,
        input.issuedAt,
        input.expiresAt,
        param(c),
      );
    return c.json({ ok: true });
  });

  app.get("/api/certidoes/:id/download", (c) => {
    const me = auth(c);
    const row = db.get<{ name: string; data: string }>(
      "SELECT data_name AS name, data FROM certidoes WHERE id = ? AND firm_id = ?",
      param(c),
      me.firmId,
    );
    if (!row || !row.data)
      throw new HttpError(404, "Sem arquivo nessa certidão.");
    return c.json(row);
  });

  app.delete("/api/certidoes/:id", (c) => {
    const me = auth(c);
    own("certidoes", param(c), me.firmId);
    db.run("DELETE FROM certidoes WHERE id = ?", param(c));
    return c.json({ ok: true });
  });
}
