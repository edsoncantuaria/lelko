import type { Hono } from "hono";
import { z } from "zod";
import { dateStr, money, type Context } from "./context.js";
import {
  PLANS,
  daysUntil,
  effectiveCents,
  feeStatus,
  obligationState,
  parseCompetence,
  readjustedCents,
  validityState,
} from "./domain.js";
import {
  CHARGE_COLS,
  createCharge,
  markChargePaid,
  recordWebhook,
  verifyMercadoPagoSignature,
  verifyStripeSignature,
} from "./payments.js";
import { HttpError, id, nowIso, todaySP } from "./util.js";

export function registerHonorarios(app: Hono, ctx: Context) {
  const { db, auth, body, param, own, paymentEnv, sendMail, now, deps } = ctx;
  const today = () => todaySP(now());

  // ---------- Contratos e cobranças de honorários ----------
  app.get("/api/fees", (c) => {
    const me = auth(c);
    const contracts = db.all(
      `SELECT fc.id, fc.client_id AS clientId, fc.monthly_cents AS monthlyCents,
       fc.due_day AS dueDay, fc.started_at AS startedAt,
       fc.readjust_percent AS readjustPercent, fc.readjust_at AS readjustAt, fc.active,
       cl.name AS clientName, cl.logo AS clientLogo
       FROM fee_contracts fc JOIN clients cl ON cl.id = fc.client_id
       WHERE fc.firm_id = ? ORDER BY cl.name`,
      me.firmId,
    );
    const chargeRows = db.all<
      Record<string, unknown> & {
        amountCents: number;
        paidCents: number;
        dueDate: string;
        canceledAt: string;
      }
    >(
      `SELECT f.id, f.client_id AS clientId, f.competence, f.amount_cents AS amountCents,
       f.paid_cents AS paidCents, f.due_date AS dueDate, f.paid_at AS paidAt,
       f.canceled_at AS canceledAt, f.cancel_reason AS cancelReason,
       cl.name AS clientName, cl.logo AS clientLogo
       FROM fee_charges f JOIN clients cl ON cl.id = f.client_id
       WHERE f.firm_id = ? ORDER BY f.due_date DESC, cl.name`,
      me.firmId,
    );
    const payments = db.all(
      `SELECT p.id, p.charge_id AS chargeId, p.client_id AS clientId, p.amount_cents AS amountCents,
       p.paid_on AS paidOn, p.number, p.balance_cents AS balanceCents
       FROM fee_payments p WHERE p.firm_id = ? ORDER BY p.created_at DESC`,
      me.firmId,
    );
    return c.json({
      contracts,
      payments,
      charges: chargeRows.map((r) => ({
        ...r,
        balanceCents: r.canceledAt
          ? 0
          : Math.max(0, r.amountCents - r.paidCents),
        status: feeStatus(
          r.amountCents,
          r.paidCents,
          r.dueDate,
          today(),
          !!r.canceledAt,
        ),
      })),
    });
  });

  app.post("/api/fees/contracts", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        clientId: z.string().min(1),
        monthlyCents: money.min(100),
        dueDay: z.number().int().min(1).max(28).default(10),
        startedAt: dateStr,
        readjustPercent: z.number().min(-50).max(200).default(0),
        readjustAt: dateStr,
      }),
    );
    own("clients", input.clientId, me.firmId);
    const existing = db.get<{ id: string }>(
      "SELECT id FROM fee_contracts WHERE client_id = ? AND firm_id = ?",
      input.clientId,
      me.firmId,
    );
    if (existing) {
      db.run(
        `UPDATE fee_contracts SET monthly_cents=?, due_day=?, started_at=?,
         readjust_percent=?, readjust_at=?, active=1 WHERE id=?`,
        input.monthlyCents,
        input.dueDay,
        input.startedAt,
        input.readjustPercent,
        input.readjustAt,
        existing.id,
      );
      return c.json({ id: existing.id });
    }
    const contractId = id("ctr");
    db.run(
      `INSERT INTO fee_contracts (id, firm_id, client_id, monthly_cents, due_day, started_at,
       readjust_percent, readjust_at, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
      contractId,
      me.firmId,
      input.clientId,
      input.monthlyCents,
      input.dueDay,
      input.startedAt,
      input.readjustPercent,
      input.readjustAt,
      nowIso(),
    );
    return c.json({ id: contractId }, 201);
  });

  /** Aplica o reajuste percentual registrado ao valor mensal do contrato. */
  app.post("/api/fees/contracts/:id/readjust", async (c) => {
    const me = auth(c);
    own("fee_contracts", param(c), me.firmId);
    const input = await body(
      c,
      z.object({ percent: z.number().min(-50).max(200) }),
    );
    const row = db.get<{ monthlyCents: number }>(
      "SELECT monthly_cents AS monthlyCents FROM fee_contracts WHERE id = ?",
      param(c),
    )!;
    const next = readjustedCents(row.monthlyCents, input.percent);
    db.run(
      "UPDATE fee_contracts SET monthly_cents=?, readjust_percent=?, readjust_at=? WHERE id=?",
      next,
      input.percent,
      today(),
      param(c),
    );
    return c.json({ monthlyCents: next });
  });

  app.post("/api/fees/generate", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({ competence: z.string().min(7).max(7) }),
    );
    const { year, month } = parseCompetence(input.competence);
    const contracts = db.all<{
      clientId: string;
      monthlyCents: number;
      dueDay: number;
    }>(
      `SELECT fc.client_id AS clientId, fc.monthly_cents AS monthlyCents, fc.due_day AS dueDay
       FROM fee_contracts fc JOIN clients cl ON cl.id = fc.client_id
       WHERE fc.firm_id = ? AND fc.active = 1 AND cl.active = 1`,
      me.firmId,
    );
    let created = 0;
    db.tx(() => {
      for (const contract of contracts) {
        if (
          db.get(
            "SELECT id FROM fee_charges WHERE client_id=? AND competence=?",
            contract.clientId,
            input.competence,
          )
        )
          continue;
        const dueDate = `${year}-${String(month).padStart(2, "0")}-${String(contract.dueDay).padStart(2, "0")}`;
        db.run(
          `INSERT INTO fee_charges (id, firm_id, client_id, competence, amount_cents, due_date, created_at)
           VALUES (?,?,?,?,?,?,?)`,
          id("hon"),
          me.firmId,
          contract.clientId,
          input.competence,
          contract.monthlyCents,
          dueDate,
          nowIso(),
        );
        created++;
      }
    });
    return c.json({ created });
  });

  app.post("/api/fees/charges/:id/pay", async (c) => {
    const me = auth(c);
    own("fee_charges", param(c), me.firmId);
    const input = await body(c, z.object({ amountCents: money.min(1) }));
    const row = db.get<{
      clientId: string;
      amountCents: number;
      paidCents: number;
      canceledAt: string;
    }>(
      `SELECT client_id AS clientId, amount_cents AS amountCents, paid_cents AS paidCents,
       canceled_at AS canceledAt FROM fee_charges WHERE id = ?`,
      param(c),
    )!;
    if (row.canceledAt)
      throw new HttpError(409, "Cobrança cancelada: reabra antes de receber.");
    if (row.paidCents >= row.amountCents)
      throw new HttpError(409, "Essa cobrança já está quitada.");
    const paid = Math.min(row.amountCents, row.paidCents + input.amountCents);
    const applied = paid - row.paidCents;
    const paymentId = id("pag");
    db.tx(() => {
      db.run(
        "UPDATE fee_charges SET paid_cents=?, paid_at=? WHERE id=?",
        paid,
        paid >= row.amountCents ? today() : "",
        param(c),
      );
      const n = db.get<{ n: number }>(
        "SELECT COUNT(*) AS n FROM fee_payments WHERE firm_id = ?",
        me.firmId,
      )!.n;
      db.run(
        `INSERT INTO fee_payments (id, firm_id, charge_id, client_id, amount_cents, paid_on,
         number, balance_cents, created_at) VALUES (?,?,?,?,?,?,?,?,?)`,
        paymentId,
        me.firmId,
        param(c),
        row.clientId,
        applied,
        today(),
        `${today().slice(0, 4)}-${String(n + 1).padStart(4, "0")}`,
        row.amountCents - paid,
        nowIso(),
      );
    });
    return c.json({
      paymentId,
      paidCents: paid,
      balanceCents: row.amountCents - paid,
    });
  });

  /** Cancela a cobrança sem apagar o que já foi recebido nem os recibos emitidos. */
  app.post("/api/fees/charges/:id/cancel", async (c) => {
    const me = auth(c);
    own("fee_charges", param(c), me.firmId);
    const input = await body(
      c,
      z.object({ reason: z.string().trim().max(200).default("") }),
    );
    const row = db.get<{ amountCents: number; paidCents: number }>(
      "SELECT amount_cents AS amountCents, paid_cents AS paidCents FROM fee_charges WHERE id = ?",
      param(c),
    )!;
    if (row.paidCents >= row.amountCents)
      throw new HttpError(
        409,
        "Cobrança quitada não se cancela: o recibo fica.",
      );
    db.run(
      "UPDATE fee_charges SET canceled_at=?, cancel_reason=? WHERE id=?",
      today(),
      input.reason,
      param(c),
    );
    return c.json({ ok: true });
  });

  app.post("/api/fees/charges/:id/reopen", (c) => {
    const me = auth(c);
    own("fee_charges", param(c), me.firmId);
    db.run(
      "UPDATE fee_charges SET canceled_at='', cancel_reason='' WHERE id=?",
      param(c),
    );
    return c.json({ ok: true });
  });

  // ---------- Relatório de entregas e alertas ----------
  app.get("/api/report", (c) => {
    const me = auth(c);
    const from = c.req.query("from") ?? "";
    const to = c.req.query("to") ?? "";
    const rows = db.all<
      Record<string, unknown> & {
        status: string;
        dueDate: string;
        deliveredAt: string;
        clientName: string;
        responsibleName: string;
      }
    >(
      `SELECT o.id, o.code, o.name, o.competence, o.due_date AS dueDate, o.status,
       o.delivered_at AS deliveredAt, cl.name AS clientName,
       COALESCE(u.name,'Sem responsável') AS responsibleName
       FROM obligations o JOIN clients cl ON cl.id = o.client_id
       LEFT JOIN users u ON u.id = o.responsible_id
       WHERE o.firm_id = ? AND (? = '' OR o.due_date >= ?) AND (? = '' OR o.due_date <= ?)
       ORDER BY o.due_date`,
      me.firmId,
      from,
      from,
      to,
      to,
    );
    const withState = rows.map((r) => ({
      ...r,
      state: obligationState(r.status, r.dueDate, r.deliveredAt, today()),
    }));
    const group = (key: "clientName" | "responsibleName") => {
      const map = new Map<
        string,
        {
          name: string;
          total: number;
          delivered: number;
          late: number;
          open: number;
        }
      >();
      for (const r of withState) {
        if (r.state === "cancelada") continue;
        const name = r[key];
        const entry = map.get(name) ?? {
          name,
          total: 0,
          delivered: 0,
          late: 0,
          open: 0,
        };
        entry.total++;
        if (r.state === "entregue") entry.delivered++;
        else if (r.state === "entregue_atrasada" || r.state === "atrasada")
          entry.late++;
        else if (r.state !== "dispensada") entry.open++;
        map.set(name, entry);
      }
      return [...map.values()].sort(
        (a, b) => b.late - a.late || a.name.localeCompare(b.name),
      );
    };
    const feeRows = db
      .all<{
        amountCents: number;
        paidCents: number;
        dueDate: string;
        canceled: number;
      }>(
        `SELECT amount_cents AS amountCents, paid_cents AS paidCents, due_date AS dueDate,
         canceled_at != '' AS canceled FROM fee_charges WHERE firm_id = ?`,
        me.firmId,
      )
      .map((r) => ({
        ...r,
        amountCents: effectiveCents(r.amountCents, r.paidCents, !!r.canceled),
      }));
    const certidoes = db.all<{
      expiresAt: string;
      clientName: string;
      kind: string;
    }>(
      `SELECT ce.expires_at AS expiresAt, ce.kind, cl.name AS clientName
       FROM certidoes ce JOIN clients cl ON cl.id = ce.client_id WHERE ce.firm_id = ?`,
      me.firmId,
    );
    const certificates = db.all<{
      expiresAt: string;
      clientName: string;
      kind: string;
    }>(
      `SELECT ce.expires_at AS expiresAt, ce.kind, cl.name AS clientName
       FROM certificates ce JOIN clients cl ON cl.id = ce.client_id WHERE ce.firm_id = ?`,
      me.firmId,
    );
    return c.json({
      total: withState.filter((r) => r.state !== "cancelada").length,
      delivered: withState.filter((r) => r.state === "entregue").length,
      deliveredLate: withState.filter((r) => r.state === "entregue_atrasada")
        .length,
      late: withState.filter((r) => r.state === "atrasada").length,
      open: withState.filter((r) =>
        ["pendente", "em_andamento"].includes(r.state),
      ).length,
      byClient: group("clientName"),
      byResponsible: group("responsibleName"),
      fees: {
        billedCents: feeRows.reduce((s, r) => s + r.amountCents, 0),
        receivedCents: feeRows.reduce((s, r) => s + r.paidCents, 0),
        overdueCents: feeRows
          .filter((r) => r.dueDate < today() && r.paidCents < r.amountCents)
          .reduce((s, r) => s + (r.amountCents - r.paidCents), 0),
        overdueCount: feeRows.filter(
          (r) => r.dueDate < today() && r.paidCents < r.amountCents,
        ).length,
      },
      expiringCertidoes: certidoes
        .map((r) => ({
          ...r,
          daysLeft: daysUntil(r.expiresAt, today()),
          state: validityState(r.expiresAt, today()),
        }))
        .filter((r) => r.state !== "valida"),
      expiringCertificates: certificates
        .map((r) => ({
          ...r,
          daysLeft: daysUntil(r.expiresAt, today()),
          state: validityState(r.expiresAt, today()),
        }))
        .filter((r) => r.state !== "valida"),
    });
  });

  /** Lembrete de vencimentos dos próximos 7 dias para a equipe, por SMTP. */
  app.post("/api/reminders/send", async (c) => {
    const me = auth(c);
    const limit = new Date(now().getTime() + 7 * 864e5);
    const rows = db.all<{
      name: string;
      dueDate: string;
      clientName: string;
      state: string;
    }>(
      `SELECT o.name, o.due_date AS dueDate, cl.name AS clientName, o.status AS state
       FROM obligations o JOIN clients cl ON cl.id = o.client_id
       WHERE o.firm_id = ? AND o.status IN ('pendente','em_andamento') AND o.due_date <= ?
       ORDER BY o.due_date`,
      me.firmId,
      todaySP(limit),
    );
    const users = db.all<{ email: string }>(
      "SELECT email FROM users WHERE firm_id = ? AND active = 1",
      me.firmId,
    );
    const lines = rows.map(
      (r) => `- ${r.dueDate} · ${r.clientName} · ${r.name}`,
    );
    const text = lines.length
      ? `Vencimentos até ${todaySP(limit)}:\n\n${lines.join("\n")}\n`
      : "Sem vencimento aberto nos próximos 7 dias.\n";
    for (const user of users)
      await sendMail(user.email, "Vencimentos no Razio", text);
    return c.json({ sent: users.length, obligations: rows.length });
  });

  // ---------- Plano e cobrança ----------
  app.get("/api/billing", (c) => {
    const me = auth(c);
    return c.json({
      plan: me.plan,
      plans: PLANS,
      stripeModoTeste: paymentEnv.stripeKey.startsWith("sk_test_"),
      usage: {
        clients: db.get<{ n: number }>(
          "SELECT COUNT(*) AS n FROM clients WHERE firm_id=? AND active=1",
          me.firmId,
        )!.n,
        users: db.get<{ n: number }>(
          "SELECT COUNT(*) AS n FROM users WHERE firm_id=? AND active=1",
          me.firmId,
        )!.n,
      },
      charges: db.all(
        `SELECT ${CHARGE_COLS} FROM charges WHERE firm_id = ? ORDER BY created_at DESC LIMIT 20`,
        me.firmId,
      ),
    });
  });

  app.post("/api/billing/charge", async (c) => {
    const me = auth(c);
    const input = await body(
      c,
      z.object({
        plan: z.string().min(1),
        provider: z.enum(["pix", "stripe", "mercadopago"]),
        installments: z.number().int().min(1).max(12).default(1),
      }),
    );
    const plan = PLANS.find((p) => p.key === input.plan);
    if (!plan) throw new HttpError(400, "Escolha um plano válido.");
    const charge = await createCharge(
      db,
      {
        firmId: me.firmId,
        firmName: me.firmName,
        purpose: "plan",
        refId: plan.key,
        title: `Razio — plano ${plan.name}`,
        provider: input.provider,
        amountCents: plan.priceCents,
        installments: input.installments,
      },
      paymentEnv,
      deps.fetchFn ?? fetch,
    );
    return c.json({ charge }, 201);
  });

  app.post("/api/webhooks/stripe", async (c) => {
    const payload = await c.req.text();
    if (
      !verifyStripeSignature(
        payload,
        c.req.header("stripe-signature") ?? "",
        paymentEnv.stripeWebhookSecret,
      )
    )
      throw new HttpError(401, "Assinatura inválida.");
    const event = JSON.parse(payload) as {
      id: string;
      type: string;
      data?: {
        object?: {
          payment_status?: string;
          metadata?: { charge_id?: string };
        };
      };
    };
    if (!recordWebhook(db, "stripe", event.id))
      return c.json({ ok: true, duplicate: true });
    const chargeId = event.data?.object?.metadata?.charge_id;
    // boleto e outros meios assíncronos concluem o checkout ainda "unpaid"
    const paid =
      event.type === "checkout.session.async_payment_succeeded" ||
      (event.type === "checkout.session.completed" &&
        event.data?.object?.payment_status === "paid");
    if (paid && chargeId) markChargePaid(db, chargeId);
    return c.json({ ok: true });
  });

  app.post("/api/webhooks/mercadopago", async (c) => {
    const payload = (await c.req.json().catch(() => ({}))) as {
      id?: number | string;
      type?: string;
      data?: { id?: string };
    };
    const dataId = String(payload.data?.id ?? c.req.query("data.id") ?? "");
    if (
      !verifyMercadoPagoSignature(
        dataId,
        c.req.header("x-request-id") ?? "",
        c.req.header("x-signature") ?? "",
        paymentEnv.mercadoPagoWebhookSecret,
      )
    )
      throw new HttpError(401, "Assinatura inválida.");
    if (!recordWebhook(db, "mercadopago", String(payload.id ?? dataId)))
      return c.json({ ok: true, duplicate: true });
    if (payload.type === "payment" && dataId && paymentEnv.mercadoPagoToken) {
      const fetchFn = deps.fetchFn ?? fetch;
      const res = await fetchFn(
        `https://api.mercadopago.com/v1/payments/${dataId}`,
        {
          headers: { Authorization: `Bearer ${paymentEnv.mercadoPagoToken}` },
        },
      );
      if (res.ok) {
        const payment = (await res.json()) as {
          status?: string;
          external_reference?: string;
        };
        if (payment.status === "approved" && payment.external_reference)
          markChargePaid(db, payment.external_reference);
      }
    }
    return c.json({ ok: true });
  });
}
