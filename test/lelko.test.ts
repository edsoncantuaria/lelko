import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import {
  daysUntil,
  dueDateFor,
  feeStatus,
  obligationState,
  readjustedCents,
  splitInstallments,
  templatesFor,
  validityState,
} from "../src/domain.js";
import {
  pixCode,
  verifyMercadoPagoSignature,
  verifyStripeSignature,
} from "../src/payments.js";
import { seedDemo } from "../src/seed.js";

const fixedNow = () => new Date("2026-12-13T12:00:00-03:00");

function makeApp(
  extra: Parameters<typeof createApp>[0] = { db: new Db(":memory:") },
) {
  return createApp({ now: fixedNow, ...extra });
}
async function register(app: ReturnType<typeof createApp>) {
  const res = await app.request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firmName: "Escritório Teste",
      name: "Ana Teste",
      email: "ana@teste.example.com",
      password: "senha-teste-2026",
    }),
  });
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")!.split(";")[0];
}
const json = (cookie: string, payload: unknown) => ({
  method: "POST",
  headers: { "Content-Type": "application/json", Cookie: cookie },
  body: JSON.stringify(payload),
});

describe("domínio", () => {
  it("gera obrigações por regime e competência", () => {
    const simples = templatesFor("simples", "2026-11").map((t) => t.code);
    expect(simples).toContain("DAS");
    expect(simples).toContain("DCTFWEB");
    expect(simples).not.toContain("DEFIS");
    expect(templatesFor("simples", "2026-12").map((t) => t.code)).toContain(
      "DEFIS",
    );
    expect(templatesFor("mei", "2026-11").map((t) => t.code)).toEqual([
      "DAS-MEI",
    ]);
    const presumido = templatesFor("presumido", "2026-12").map((t) => t.code);
    expect(presumido).toContain("ECD");
    expect(presumido).toContain("IRPJ-CSLL");
  });
  it("calcula vencimentos recorrentes e anuais", () => {
    const das = templatesFor("simples", "2026-11").find(
      (t) => t.code === "DAS",
    )!;
    expect(dueDateFor(das, "2026-11")).toBe("2026-12-20");
    const defis = templatesFor("simples", "2026-12").find(
      (t) => t.code === "DEFIS",
    )!;
    expect(dueDateFor(defis, "2026-12")).toBe("2027-03-31");
    const efd = templatesFor("real", "2026-11").find(
      (t) => t.code === "EFD-CONTRIB",
    )!;
    expect(dueDateFor(efd, "2026-11")).toBe("2027-01-10");
  });
  it("classifica entrega, atraso, honorário e validade", () => {
    expect(obligationState("pendente", "2026-12-10", "", "2026-12-13")).toBe(
      "atrasada",
    );
    expect(
      obligationState("entregue", "2026-12-10", "2026-12-12", "2026-12-13"),
    ).toBe("entregue_atrasada");
    expect(
      obligationState("entregue", "2026-12-10", "2026-12-09", "2026-12-13"),
    ).toBe("entregue");
    expect(feeStatus(10000, 0, "2026-12-10", "2026-12-13")).toBe("vencido");
    expect(feeStatus(10000, 5000, "2026-12-20", "2026-12-13")).toBe("parcial");
    expect(feeStatus(10000, 10000, "2026-12-10", "2026-12-13")).toBe(
      "recebido",
    );
    expect(validityState("2026-12-20", "2026-12-13")).toBe("vencendo");
    expect(validityState("2026-12-01", "2026-12-13")).toBe("vencida");
    expect(daysUntil("2027-01-13", "2026-12-13")).toBe(31);
    expect(readjustedCents(100000, 4.5)).toBe(104500);
  });
  it("parcela de 1 a 12 e gera Pix com CRC", () => {
    expect(splitInstallments(10000, 3)).toEqual([3334, 3333, 3333]);
    expect(() => splitInstallments(10000, 13)).toThrow();
    expect(
      pixCode("chave@exemplo.com", "Escritorio", "SAO PAULO", 14900, "chg_1"),
    ).toContain("BR.GOV.BCB.PIX");
  });
  it("verifica assinaturas de webhook", () => {
    const payload = '{"id":"evt_1"}';
    const sig = createHmac("sha256", "segredo")
      .update(`123.${payload}`)
      .digest("hex");
    expect(verifyStripeSignature(payload, `t=123,v1=${sig}`, "segredo")).toBe(
      true,
    );
    expect(verifyStripeSignature(payload, `t=123,v1=${sig}`, "outro")).toBe(
      false,
    );
    const manifest = "id:999;request-id:req1;ts:123;";
    const mp = createHmac("sha256", "segredo").update(manifest).digest("hex");
    expect(
      verifyMercadoPagoSignature("999", "req1", `ts=123,v1=${mp}`, "segredo"),
    ).toBe(true);
  });
});

describe("API", () => {
  it("fluxo completo: cliente, obrigações, tarefa, documento, honorário, certidão e relatório", async () => {
    const app = makeApp();
    const cookie = await register(app);
    const clientRes = await app.request(
      "/api/clients",
      json(cookie, {
        name: "Empresa Teste LTDA",
        regime: "simples",
        document: "11.111.111/0001-11",
      }),
    );
    expect(clientRes.status).toBe(201);
    const { id: clientId } = (await clientRes.json()) as { id: string };

    const gen = await app.request(
      "/api/obligations/generate",
      json(cookie, { competence: "2026-11" }),
    );
    const genBody = (await gen.json()) as {
      created: number;
      obligations: { code: string; dueDate: string; id: string }[];
    };
    expect(genBody.created).toBeGreaterThanOrEqual(5);
    expect(genBody.obligations.find((o) => o.code === "DAS")?.dueDate).toBe(
      "2026-12-20",
    );
    const genAgain = await app.request(
      "/api/obligations/generate",
      json(cookie, { competence: "2026-11" }),
    );
    expect(((await genAgain.json()) as { created: number }).created).toBe(0);

    const das = genBody.obligations.find((o) => o.code === "DAS")!;
    const deliver = await app.request(`/api/obligations/${das.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({
        status: "entregue",
        protocol: "REC-1",
        amountCents: 123456,
      }),
    });
    expect(deliver.status).toBe(200);

    const task = await app.request(
      "/api/tasks",
      json(cookie, {
        clientId,
        title: "Fechar o mês",
        competence: "2026-11",
        dueDate: "2026-12-18",
        checklist: [{ label: "Receber documentos", done: true }],
      }),
    );
    expect(task.status).toBe(201);

    const doc = await app.request(
      "/api/documents",
      json(cookie, {
        clientId,
        competence: "2026-11",
        category: "fiscal",
        name: "notas.pdf",
        data: "data:application/pdf;base64,JVBERi0xLjQKJUVPRgo=",
      }),
    );
    expect(doc.status).toBe(201);
    const badDoc = await app.request(
      "/api/documents",
      json(cookie, {
        clientId,
        name: "x.exe",
        data: "data:application/octet-stream;base64,AAAA",
      }),
    );
    expect(badDoc.status).toBe(400);

    await app.request(
      "/api/fees/contracts",
      json(cookie, { clientId, monthlyCents: 89000, dueDay: 10 }),
    );
    const feesGen = await app.request(
      "/api/fees/generate",
      json(cookie, { competence: "2026-12" }),
    );
    expect(((await feesGen.json()) as { created: number }).created).toBe(1);
    const fees = (await (
      await app.request("/api/fees", { headers: { Cookie: cookie } })
    ).json()) as {
      charges: { id: string; status: string }[];
    };
    expect(fees.charges[0].status).toBe("vencido");
    const pay = await app.request(
      `/api/fees/charges/${fees.charges[0].id}/pay`,
      json(cookie, { amountCents: 40000 }),
    );
    expect(((await pay.json()) as { balanceCents: number }).balanceCents).toBe(
      49000,
    );

    const certidao = await app.request(
      "/api/certidoes",
      json(cookie, { clientId, kind: "federal", expiresAt: "2026-12-25" }),
    );
    expect(certidao.status).toBe(201);
    const cert = await app.request(
      "/api/certificates",
      json(cookie, {
        clientId,
        kind: "A1",
        issuer: "AC Teste",
        expiresAt: "2026-12-20",
      }),
    );
    expect(cert.status).toBe(201);

    const report = (await (
      await app.request("/api/report", { headers: { Cookie: cookie } })
    ).json()) as {
      delivered: number;
      expiringCertidoes: unknown[];
      expiringCertificates: unknown[];
      fees: { overdueCents: number };
    };
    expect(report.delivered).toBe(1);
    expect(report.expiringCertidoes).toHaveLength(1);
    expect(report.expiringCertificates).toHaveLength(1);
    expect(report.fees.overdueCents).toBe(49000);
  });

  it("sem SMTP e sem provedor de pagamento, erro claro (nunca demo)", async () => {
    const app = makeApp({
      db: new Db(":memory:"),
      mailEnv: { host: "", port: 587, user: "", pass: "", from: "" },
      paymentEnv: {
        pixKey: "",
        pixCity: "SAO PAULO",
        stripeKey: "",
        stripeWebhookSecret: "",
        mercadoPagoToken: "",
        mercadoPagoWebhookSecret: "",
        appUrl: "http://localhost:4173",
      },
    });
    const cookie = await register(app);
    const reminder = await app.request("/api/reminders/send", json(cookie, {}));
    expect(reminder.status).toBe(503);
    expect(((await reminder.json()) as { error: string }).error).toContain(
      "SMTP_HOST",
    );
    const charge = await app.request(
      "/api/billing/charge",
      json(cookie, {
        plan: "essencial",
        provider: "pix",
        amountCents: 7450,
        installments: 2,
      }),
    );
    expect(charge.status).toBe(503);
    expect(((await charge.json()) as { error: string }).error).toContain(
      "PIX_KEY",
    );
    const forgot = await app.request("/api/auth/forgot", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "ana@teste.example.com" }),
    });
    expect(forgot.status).toBe(503);
  });

  it.each([
    ["sk_test_ficticia", true],
    ["sk_live_ficticia", false],
    ["", false],
  ])("billing com chave Stripe %j: modo teste = %s", async (key, expected) => {
    const app = makeApp({
      db: new Db(":memory:"),
      paymentEnv: {
        pixKey: "",
        pixCity: "SAO PAULO",
        stripeKey: key,
        stripeWebhookSecret: "",
        mercadoPagoToken: "",
        mercadoPagoWebhookSecret: "",
        appUrl: "http://localhost:4173",
      },
    });
    const cookie = await register(app);
    const res = await app.request("/api/billing", {
      headers: { Cookie: cookie },
    });
    const text = await res.text();
    expect(JSON.parse(text).stripeModoTeste).toBe(expected);
    expect(text).not.toContain("sk_");
  });

  it("cobra o preço oficial do plano e ignora o valor do cliente", async () => {
    const db = new Db(":memory:");
    const app = makeApp({
      db,
      paymentEnv: {
        pixKey: "pix@teste.example.com",
        pixCity: "SAO PAULO",
        stripeKey: "",
        stripeWebhookSecret: "whsec_teste",
        mercadoPagoToken: "",
        mercadoPagoWebhookSecret: "",
        appUrl: "http://localhost:4173",
      },
    });
    const cookie = await register(app);
    const res = await app.request(
      "/api/billing/charge",
      json(cookie, { plan: "rede", provider: "pix", amountCents: 100 }),
    );
    expect(res.status).toBe(201);
    const { charge } = (await res.json()) as {
      charge: { id: string; amountCents: number };
    };
    expect(charge.amountCents).toBe(59900);
    const stored = () =>
      db.get<{ amount: number }>(
        "SELECT amount_cents AS amount FROM charges WHERE id = ?",
        charge.id,
      )!.amount;
    expect(stored()).toBe(59900);

    const confirm = async (eventId: string) => {
      const payload = JSON.stringify({
        id: eventId,
        type: "checkout.session.completed",
        data: {
          object: {
            payment_status: "paid",
            metadata: { charge_id: charge.id },
          },
        },
      });
      const v1 = createHmac("sha256", "whsec_teste")
        .update(`1.${payload}`)
        .digest("hex");
      const hook = await app.request("/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": `t=1,v1=${v1}` },
        body: payload,
      });
      expect(hook.status).toBe(200);
    };
    const firmPlan = () =>
      db.get<{ plan: string }>("SELECT plan FROM firms")!.plan;
    const initialPlan = firmPlan();
    expect(initialPlan).not.toBe("rede");

    // cobrança antiga, criada abaixo do preço antes da correção
    db.run("UPDATE charges SET amount_cents = 59899 WHERE id = ?", charge.id);
    await confirm("evt_parcial");
    expect(firmPlan()).toBe(initialPlan);

    db.run(
      "UPDATE charges SET amount_cents = 59900, status = 'pending' WHERE id = ?",
      charge.id,
    );
    await confirm("evt_cheio");
    expect(firmPlan()).toBe("rede");
  });

  it.each([
    ["checkout.session.completed", "unpaid", false],
    ["checkout.session.completed", "paid", true],
    ["checkout.session.async_payment_succeeded", "paid", true],
  ])("webhook Stripe %s (%s): paga = %s", async (type, status, pays) => {
    const db = new Db(":memory:");
    const app = makeApp({
      db,
      paymentEnv: {
        pixKey: "pix@teste.example.com",
        pixCity: "SAO PAULO",
        stripeKey: "",
        stripeWebhookSecret: "whsec_teste",
        mercadoPagoToken: "",
        mercadoPagoWebhookSecret: "",
        appUrl: "http://localhost:4173",
      },
    });
    const cookie = await register(app);
    const res = await app.request(
      "/api/billing/charge",
      json(cookie, { plan: "rede", provider: "pix" }),
    );
    const { charge } = (await res.json()) as { charge: { id: string } };
    const send = async (id: string, type: string, payment_status: string) => {
      const payload = JSON.stringify({
        id,
        type,
        data: {
          object: { payment_status, metadata: { charge_id: charge.id } },
        },
      });
      const v1 = createHmac("sha256", "whsec_teste")
        .update(`1.${payload}`)
        .digest("hex");
      const hook = await app.request("/api/webhooks/stripe", {
        method: "POST",
        headers: { "stripe-signature": `t=1,v1=${v1}` },
        body: payload,
      });
      expect(hook.status).toBe(200);
    };
    const state = () => ({
      status: db.get<{ status: string }>(
        "SELECT status FROM charges WHERE id = ?",
        charge.id,
      )!.status,
      plan: db.get<{ plan: string }>("SELECT plan FROM firms")!.plan,
    });
    const before = state();

    // o "completed" pendente do boleto não pode bloquear a compensação depois
    if (type.endsWith("async_payment_succeeded"))
      await send("evt_pendente", "checkout.session.completed", "unpaid");
    await send("evt_teste", type, status);

    expect(state()).toEqual(pays ? { status: "paid", plan: "rede" } : before);
  });

  it("isola escritórios e exige sessão", async () => {
    const app = makeApp();
    const cookie = await register(app);
    const noAuth = await app.request("/api/clients");
    expect(noAuth.status).toBe(401);
    const created = await app.request(
      "/api/clients",
      json(cookie, { name: "Empresa Um" }),
    );
    const { id } = (await created.json()) as { id: string };
    const other = await app.request("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        firmName: "Outro Escritório",
        name: "Beto",
        email: "beto@teste.example.com",
        password: "senha-teste-2026",
      }),
    });
    const otherCookie = other.headers.get("set-cookie")!.split(";")[0];
    const cross = await app.request(`/api/clients/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Cookie: otherCookie },
      body: JSON.stringify({ name: "Invadida" }),
    });
    expect(cross.status).toBe(404);
  });

  it("seed de demonstração é rotulado e idempotente", () => {
    const db = new Db(":memory:");
    seedDemo(db);
    seedDemo(db);
    const firm = db.get<{ name: string }>("SELECT name FROM firms LIMIT 1");
    expect(firm?.name).toContain("dados fictícios");
    expect(db.get<{ n: number }>("SELECT COUNT(*) AS n FROM clients")?.n).toBe(
      6,
    );
  });
});
