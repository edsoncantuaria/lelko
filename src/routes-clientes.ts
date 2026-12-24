import type { Hono } from "hono";
import { z } from "zod";
import { dateStr, isoDate, str, type Context } from "./context.js";
import {
  REGIMES,
  daysUntil,
  documentDigits,
  planOf,
  validityState,
} from "./domain.js";
import {
  HttpError,
  hashPassword,
  id,
  nowIso,
  todaySP,
  validatePhoto,
} from "./util.js";

const clientSchema = z.object({
  name: z.string().trim().min(2).max(160),
  document: str(30),
  regime: z.enum(REGIMES).default("simples"),
  segment: str(80),
  email: str(160),
  phone: str(40),
  contactName: str(120),
  contactPhoto: z.string().max(1_500_000).default(""),
  responsibleId: str(60),
  logo: z.string().max(1_500_000).default(""),
  notes: str(600),
});

export function registerClientes(app: Hono, ctx: Context) {
  const { db, auth, body, param, own, now } = ctx;

  /** CNPJ/CPF com 11 ou 14 dígitos e sem repetir dentro do escritório. */
  const checkDocument = (firmId: string, document: string, selfId = "") => {
    const digits = documentDigits(document);
    if (!digits) return;
    const others = db.all<{ document: string }>(
      "SELECT document FROM clients WHERE firm_id = ? AND id != ?",
      firmId,
      selfId,
    );
    if (others.some((o) => o.document.replace(/\D/g, "") === digits))
      throw new HttpError(
        409,
        "Já existe cliente com esse CNPJ/CPF neste escritório.",
      );
  };

  app.get("/api/clients", (c) => {
    const me = auth(c);
    const q = (c.req.query("q") ?? "").toLowerCase();
    const rows = db.all<
      Record<string, unknown> & { name: string; document: string }
    >(
      `SELECT cl.id, cl.name, cl.document, cl.regime, cl.segment, cl.email, cl.phone,
       cl.contact_name AS contactName, cl.contact_photo AS contactPhoto,
       cl.responsible_id AS responsibleId, cl.logo, cl.active, cl.notes,
       COALESCE(u.name,'') AS responsibleName,
       (SELECT COUNT(*) FROM obligations o WHERE o.client_id = cl.id AND o.status IN ('pendente','em_andamento') AND o.due_date < ?) AS lateCount
       FROM clients cl LEFT JOIN users u ON u.id = cl.responsible_id
       WHERE cl.firm_id = ? ORDER BY cl.active DESC, cl.name`,
      todaySP(now()),
      me.firmId,
    );
    const digits = q.replace(/\D/g, "");
    return c.json({
      clients: q
        ? rows.filter(
            (r) =>
              r.name.toLowerCase().includes(q) ||
              r.document.toLowerCase().includes(q) ||
              (digits.length > 0 &&
                r.document.replace(/\D/g, "").includes(digits)),
          )
        : rows,
    });
  });

  app.post("/api/clients", async (c) => {
    const me = auth(c);
    const input = await body(c, clientSchema);
    const plan = planOf(me.plan);
    const count = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM clients WHERE firm_id = ? AND active = 1",
      me.firmId,
    )!.n;
    if (count >= plan.maxClients)
      throw new HttpError(
        403,
        `O plano ${plan.name} aceita até ${plan.maxClients} clientes ativos. Troque de plano para cadastrar mais.`,
      );
    if (input.responsibleId) own("users", input.responsibleId, me.firmId);
    checkDocument(me.firmId, input.document);
    const clientId = id("cli");
    db.run(
      `INSERT INTO clients (id, firm_id, name, document, regime, segment, email, phone,
       contact_name, contact_photo, responsible_id, logo, notes, created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      clientId,
      me.firmId,
      input.name,
      input.document,
      input.regime,
      input.segment,
      input.email,
      input.phone,
      input.contactName,
      validatePhoto(input.contactPhoto),
      input.responsibleId,
      validatePhoto(input.logo),
      input.notes,
      nowIso(),
    );
    return c.json({ id: clientId }, 201);
  });

  app.put("/api/clients/:id", async (c) => {
    const me = auth(c);
    own("clients", param(c), me.firmId);
    const input = await body(c, clientSchema);
    if (input.responsibleId) own("users", input.responsibleId, me.firmId);
    checkDocument(me.firmId, input.document, param(c));
    db.run(
      `UPDATE clients SET name=?, document=?, regime=?, segment=?, email=?, phone=?,
       contact_name=?, contact_photo=?, responsible_id=?, logo=?, notes=? WHERE id=?`,
      input.name,
      input.document,
      input.regime,
      input.segment,
      input.email,
      input.phone,
      input.contactName,
      validatePhoto(input.contactPhoto),
      input.responsibleId,
      validatePhoto(input.logo),
      input.notes,
      param(c),
    );
    return c.json({ ok: true });
  });

  app.post("/api/clients/:id/active", async (c) => {
    const me = auth(c);
    own("clients", param(c), me.firmId);
    const input = await body(c, z.object({ active: z.boolean() }));
    db.run(
      "UPDATE clients SET active=? WHERE id=?",
      input.active ? 1 : 0,
      param(c),
    );
    return c.json({ ok: true });
  });

  // ---------- Certificados digitais: só metadados, nunca a senha ----------
  app.get("/api/certificates", (c) => {
    const me = auth(c);
    const today = todaySP(now());
    const rows = db.all<Record<string, unknown> & { expiresAt: string }>(
      `SELECT ce.id, ce.client_id AS clientId, ce.kind, ce.issuer, ce.serial, ce.holder,
       ce.issued_at AS issuedAt, ce.expires_at AS expiresAt, ce.notes,
       cl.name AS clientName, cl.logo AS clientLogo
       FROM certificates ce JOIN clients cl ON cl.id = ce.client_id
       WHERE ce.firm_id = ? ORDER BY ce.expires_at`,
      me.firmId,
    );
    return c.json({
      certificates: rows.map((r) => ({
        ...r,
        daysLeft: daysUntil(r.expiresAt, today),
        state: validityState(r.expiresAt, today),
      })),
    });
  });

  app.post("/api/certificates", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        kind: z.enum(["A1", "A3", "e-CNPJ", "e-CPF", "outro"]).default("A1"),
        issuer: str(120),
        serial: str(80),
        holder: str(160),
        issuedAt: dateStr,
        expiresAt: isoDate,
        notes: str(400),
      }),
    );
    own("clients", input.clientId, me.firmId);
    if (input.issuedAt && input.expiresAt < input.issuedAt)
      throw new HttpError(
        400,
        "A validade do certificado precisa ser depois da emissão.",
      );
    const certId = id("cer");
    db.run(
      `INSERT INTO certificates (id, firm_id, client_id, kind, issuer, serial, holder,
       issued_at, expires_at, notes, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
      certId,
      me.firmId,
      input.clientId,
      input.kind,
      input.issuer,
      input.serial,
      input.holder,
      input.issuedAt,
      input.expiresAt,
      input.notes,
      nowIso(),
    );
    return c.json({ id: certId }, 201);
  });

  app.put("/api/certificates/:id", async (c) => {
    const me = auth(c);
    own("certificates", param(c), me.firmId);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        kind: z.enum(["A1", "A3", "e-CNPJ", "e-CPF", "outro"]).default("A1"),
        issuer: str(120),
        serial: str(80),
        holder: str(160),
        issuedAt: dateStr,
        expiresAt: isoDate,
        notes: str(400),
      }),
    );
    own("clients", input.clientId, me.firmId);
    if (input.issuedAt && input.expiresAt < input.issuedAt)
      throw new HttpError(
        400,
        "A validade do certificado precisa ser depois da emissão.",
      );
    db.run(
      `UPDATE certificates SET client_id=?, kind=?, issuer=?, serial=?, holder=?,
       issued_at=?, expires_at=?, notes=? WHERE id=?`,
      input.clientId,
      input.kind,
      input.issuer,
      input.serial,
      input.holder,
      input.issuedAt,
      input.expiresAt,
      input.notes,
      param(c),
    );
    return c.json({ ok: true });
  });

  app.delete("/api/certificates/:id", (c) => {
    const me = auth(c);
    own("certificates", param(c), me.firmId);
    db.run("DELETE FROM certificates WHERE id = ?", param(c));
    return c.json({ ok: true });
  });

  // ---------- Equipe e escritório ----------
  app.get("/api/team", (c) => {
    const me = auth(c);
    return c.json({
      users: db.all(
        `SELECT id, name, email, role, photo, active FROM users
         WHERE firm_id = ? ORDER BY active DESC, name`,
        me.firmId,
      ),
      firm: db.get(
        "SELECT name, document, logo, plan FROM firms WHERE id = ?",
        me.firmId,
      ),
    });
  });

  app.post("/api/team", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        name: z.string().trim().min(2).max(120),
        email: z.string().trim().email().max(160),
        password: z.string().min(8).max(200),
        role: z
          .enum(["socio", "contador", "assistente", "fiscal", "folha"])
          .default("contador"),
        photo: z.string().max(1_500_000).default(""),
      }),
    );
    const plan = planOf(me.plan);
    const count = db.get<{ n: number }>(
      "SELECT COUNT(*) AS n FROM users WHERE firm_id = ? AND active = 1",
      me.firmId,
    )!.n;
    if (count >= plan.maxUsers)
      throw new HttpError(
        403,
        `O plano ${plan.name} aceita até ${plan.maxUsers} usuários ativos. Troque de plano para adicionar mais.`,
      );
    if (
      db.get("SELECT id FROM users WHERE email = ?", input.email.toLowerCase())
    )
      throw new HttpError(409, "Já existe conta com esse e-mail.");
    const userId = id("usr");
    db.run(
      `INSERT INTO users (id, firm_id, name, email, password_hash, role, photo, created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      userId,
      me.firmId,
      input.name,
      input.email.toLowerCase(),
      hashPassword(input.password),
      input.role,
      validatePhoto(input.photo),
      nowIso(),
    );
    return c.json({ id: userId }, 201);
  });

  app.put("/api/team/:id", async (c) => {
    const me = auth(c);
    own("users", param(c), me.firmId);
    const input = await body(
      c,
      z.object({
        name: z.string().trim().min(2).max(120),
        role: z
          .enum(["socio", "contador", "assistente", "fiscal", "folha"])
          .default("contador"),
        photo: z.string().max(1_500_000).default(""),
        active: z.boolean().default(true),
      }),
    );
    db.run(
      "UPDATE users SET name=?, role=?, photo=?, active=? WHERE id=?",
      input.name,
      input.role,
      validatePhoto(input.photo),
      input.active ? 1 : 0,
      param(c),
    );
    return c.json({ ok: true });
  });

  app.put("/api/firm", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        name: z.string().trim().min(2).max(160),
        document: str(30),
        logo: z.string().max(1_500_000).default(""),
      }),
    );
    db.run(
      "UPDATE firms SET name=?, document=?, logo=? WHERE id=?",
      input.name,
      input.document,
      validatePhoto(input.logo),
      me.firmId,
    );
    return c.json({ ok: true });
  });
}
