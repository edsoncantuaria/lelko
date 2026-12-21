import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import { demoSeedAllowed } from "../src/seed.js";

const fixedNow = () => new Date("2026-12-13T12:00:00-03:00");
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
const PDF = "data:application/pdf;base64,JVBERi0xLjQKJUVPRgo=";

type App = ReturnType<typeof createApp>;
const headers = (cookie: string) => ({
  "Content-Type": "application/json",
  Cookie: cookie,
});
const call = (
  app: App,
  cookie: string,
  method: string,
  path: string,
  body?: unknown,
) =>
  app.request(path, {
    method,
    headers: headers(cookie),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const read = async <T>(res: Response) => (await res.json()) as T;

async function register(app: App, email: string, firmName: string) {
  const res = await app.request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firmName,
      name: "Ana Teste",
      email,
      password: "senha-teste-2026",
    }),
  });
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")!.split(";")[0];
}

describe("jornada: dado criado no fluxo conversa entre as telas", () => {
  it("cliente criado reaparece em obrigações, tarefas, honorários, recibo, relatório e exportação", async () => {
    const db = new Db(":memory:");
    const app = createApp({ db, now: fixedNow });
    const cookie = await register(
      app,
      "ana@jornada.example.com",
      "Escritório Jornada",
    );

    // cliente com logo, regime e CNPJ
    const created = await call(app, cookie, "POST", "/api/clients", {
      name: "Oficina Fluxo LTDA",
      regime: "presumido",
      document: "12.345.678/0001-95",
      logo: PNG,
    });
    expect(created.status).toBe(201);
    const { id: clientId } = await read<{ id: string }>(created);
    expect(
      (
        await call(app, cookie, "POST", "/api/clients", {
          name: "Outra",
          document: "12345678000195",
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await call(app, cookie, "POST", "/api/clients", {
          name: "Curta",
          document: "123",
        })
      ).status,
    ).toBe(400);

    // obrigações geradas pelo regime, com logo do cliente
    const gen = await read<{
      created: number;
      obligations: {
        id: string;
        code: string;
        clientLogo: string;
        clientName: string;
      }[];
    }>(
      await call(app, cookie, "POST", "/api/obligations/generate", {
        competence: "2026-11",
      }),
    );
    expect(gen.created).toBe(7);
    expect(
      gen.obligations.every(
        (o) => o.clientName === "Oficina Fluxo LTDA" && o.clientLogo === PNG,
      ),
    ).toBe(true);
    const byCode = (code: string) =>
      gen.obligations.find((o) => o.code === code)!;

    // iniciar → entregar exige protocolo → remarcar → dispensar → cancelar
    const das = byCode("PIS-COFINS");
    await call(app, cookie, "PUT", `/api/obligations/${das.id}`, {
      status: "em_andamento",
    });
    expect(
      (
        await call(app, cookie, "PUT", `/api/obligations/${das.id}`, {
          status: "entregue",
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await call(app, cookie, "PUT", `/api/obligations/${das.id}`, {
          status: "entregue",
          protocol: "REC-77",
          dueDate: "2026-12-28",
        })
      ).status,
    ).toBe(200);
    await call(app, cookie, "PUT", `/api/obligations/${byCode("FGTS").id}`, {
      status: "dispensada",
    });
    await call(
      app,
      cookie,
      "PUT",
      `/api/obligations/${byCode("EFD-REINF").id}`,
      { status: "cancelada" },
    );
    const list = await read<{
      obligations: {
        code: string;
        state: string;
        dueDate: string;
        protocol: string;
      }[];
    }>(await call(app, cookie, "GET", "/api/obligations?competence=2026-11"));
    const row = (code: string) =>
      list.obligations.find((o) => o.code === code)!;
    expect(row("PIS-COFINS")).toMatchObject({
      state: "entregue",
      dueDate: "2026-12-28",
      protocol: "REC-77",
    });
    expect(row("FGTS").state).toBe("dispensada");
    expect(row("EFD-REINF").state).toBe("cancelada");

    // tarefa: criar → remarcar → concluir; outra cancelada fora do atraso
    const task = await read<{ id: string }>(
      await call(app, cookie, "POST", "/api/tasks", {
        clientId,
        title: "Apurar",
        competence: "2026-11",
        dueDate: "2026-12-01",
      }),
    );
    const cancelled = await read<{ id: string }>(
      await call(app, cookie, "POST", "/api/tasks", {
        clientId,
        title: "Cancelar esta",
        dueDate: "2026-12-01",
      }),
    );
    await call(app, cookie, "PUT", `/api/tasks/${cancelled.id}`, {
      clientId,
      title: "Cancelar esta",
      dueDate: "2026-12-01",
      status: "cancelada",
    });
    let tasks = await read<{
      tasks: { id: string; late: boolean; clientName: string }[];
    }>(await call(app, cookie, "GET", "/api/tasks"));
    expect(tasks.tasks.find((t) => t.id === task.id)).toMatchObject({
      late: true,
      clientName: "Oficina Fluxo LTDA",
    });
    expect(tasks.tasks.find((t) => t.id === cancelled.id)!.late).toBe(false);
    await call(app, cookie, "PUT", `/api/tasks/${task.id}`, {
      clientId,
      title: "Apurar",
      competence: "2026-11",
      dueDate: "2026-12-30",
      status: "concluida",
    });
    tasks = await read(await call(app, cookie, "GET", "/api/tasks"));
    expect(tasks.tasks.find((t) => t.id === task.id)!.late).toBe(false);

    // documento: anexar → baixar → excluir
    const doc = await read<{ id: string }>(
      await call(app, cookie, "POST", "/api/documents", {
        clientId,
        competence: "2026-11",
        category: "fiscal",
        name: "notas.pdf",
        data: PDF,
      }),
    );
    expect(
      (
        await read<{ data: string }>(
          await call(app, cookie, "GET", `/api/documents/${doc.id}/download`),
        )
      ).data,
    ).toBe(PDF);
    await call(app, cookie, "DELETE", `/api/documents/${doc.id}`);
    expect(
      (await call(app, cookie, "GET", `/api/documents/${doc.id}/download`))
        .status,
    ).toBe(404);

    // certidão e certificado (sem senha)
    await call(app, cookie, "POST", "/api/certidoes", {
      clientId,
      kind: "federal",
      number: "CND-1",
      expiresAt: "2026-12-20",
      data: PDF,
      dataName: "cnd.pdf",
    });
    await call(app, cookie, "POST", "/api/certificates", {
      clientId,
      kind: "A1",
      issuer: "AC",
      expiresAt: "2026-12-30",
      password: "nao-guardar",
    });
    const certs = await read<{ certificates: Record<string, unknown>[] }>(
      await call(app, cookie, "GET", "/api/certificates"),
    );
    expect(JSON.stringify(certs)).not.toContain("nao-guardar");
    expect(certs.certificates[0]).toMatchObject({
      clientName: "Oficina Fluxo LTDA",
      state: "vencendo",
    });

    // honorários: contrato → gerar → parcial → recibo → quitar → bloquear → cancelar
    await call(app, cookie, "POST", "/api/fees/contracts", {
      clientId,
      monthlyCents: 200000,
      dueDay: 10,
    });
    await call(app, cookie, "POST", "/api/fees/generate", {
      competence: "2026-12",
    });
    await call(app, cookie, "POST", "/api/fees/generate", {
      competence: "2026-11",
    });
    let fees = await read<{
      charges: { id: string; competence: string; status: string }[];
    }>(await call(app, cookie, "GET", "/api/fees"));
    const dec = fees.charges.find((c) => c.competence === "2026-12")!;
    const nov = fees.charges.find((c) => c.competence === "2026-11")!;
    const pay1 = await read<{ paymentId: string; balanceCents: number }>(
      await call(app, cookie, "POST", `/api/fees/charges/${dec.id}/pay`, {
        amountCents: 50000,
      }),
    );
    expect(pay1.balanceCents).toBe(150000);
    const receipt = await call(
      app,
      cookie,
      "GET",
      `/api/fees/payments/${pay1.paymentId}/receipt`,
    );
    const html = await receipt.text();
    expect(receipt.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("Oficina Fluxo LTDA");
    expect(html).toContain("500,00");
    const download = await call(
      app,
      cookie,
      "GET",
      `/api/fees/payments/${pay1.paymentId}/receipt?download=1`,
    );
    expect(download.headers.get("content-disposition")).toContain("attachment");
    // cancelar o saldo mantém o recebido e o recibo
    expect(
      (
        await call(app, cookie, "POST", `/api/fees/charges/${dec.id}/cancel`, {
          reason: "Contrato rescindido",
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await call(app, cookie, "POST", `/api/fees/charges/${dec.id}/pay`, {
          amountCents: 100,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await call(
          app,
          cookie,
          "GET",
          `/api/fees/payments/${pay1.paymentId}/receipt`,
        )
      ).status,
    ).toBe(200);
    // outra cobrança quitada não cancela
    await call(app, cookie, "POST", `/api/fees/charges/${nov.id}/pay`, {
      amountCents: 200000,
    });
    expect(
      (
        await call(
          app,
          cookie,
          "POST",
          `/api/fees/charges/${nov.id}/cancel`,
          {},
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await call(app, cookie, "POST", `/api/fees/charges/${nov.id}/pay`, {
          amountCents: 100,
        })
      ).status,
    ).toBe(409);
    fees = await read(await call(app, cookie, "GET", "/api/fees"));
    expect(fees.charges.find((c) => c.id === dec.id)!.status).toBe("cancelada");

    // relatório reflete tudo e não conta o cancelado como vencido
    const report = await read<{
      total: number;
      delivered: number;
      fees: {
        billedCents: number;
        receivedCents: number;
        overdueCents: number;
      };
      expiringCertidoes: unknown[];
    }>(await call(app, cookie, "GET", "/api/report"));
    expect(report.delivered).toBe(1);
    expect(report.total).toBe(gen.created - 1);
    expect(report.fees).toMatchObject({
      billedCents: 250000,
      receivedCents: 250000,
      overdueCents: 0,
    });
    expect(report.expiringCertidoes).toHaveLength(1);

    // exportação CSV e backup com o cliente criado no fluxo
    const csvRes = await call(app, cookie, "GET", "/api/export/clientes");
    const bytes = new Uint8Array(await csvRes.arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(bytes);
    expect(csv).toContain("Oficina Fluxo LTDA");
    expect(
      await (await call(app, cookie, "GET", "/api/export/obrigacoes")).text(),
    ).toContain("PIS/COFINS");
    expect(
      await (await call(app, cookie, "GET", "/api/export/recibos")).text(),
    ).toContain("2026-0001");
    const backup = await read<{
      tables: Record<string, { name?: string; data?: string }[]>;
      filesIncluded: boolean;
    }>(await call(app, cookie, "GET", "/api/export/backup"));
    expect(backup.tables["clients"][0].name).toBe("Oficina Fluxo LTDA");
    expect(backup.tables["documents"]).toHaveLength(0);
    expect(backup.tables["certidoes"][0].data).toBeUndefined();
    expect(
      (await call(app, cookie, "GET", "/api/export/desconhecido")).status,
    ).toBe(404);

    // relogar persiste e outro escritório não enxerga nada
    await call(app, cookie, "POST", "/api/auth/logout", {});
    const relog = await app.request("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "ana@jornada.example.com",
        password: "senha-teste-2026",
      }),
    });
    const cookie2 = relog.headers.get("set-cookie")!.split(";")[0];
    expect(
      (
        await read<{ clients: unknown[] }>(
          await call(app, cookie2, "GET", "/api/clients"),
        )
      ).clients,
    ).toHaveLength(1);
    const other = await register(
      app,
      "beto@jornada.example.com",
      "Outro Escritório",
    );
    expect(
      (
        await read<{ clients: unknown[] }>(
          await call(app, other, "GET", "/api/clients"),
        )
      ).clients,
    ).toHaveLength(0);
    expect(
      (
        await call(
          app,
          other,
          "GET",
          `/api/fees/payments/${pay1.paymentId}/receipt`,
        )
      ).status,
    ).toBe(404);
    expect(
      await (await call(app, other, "GET", "/api/export/clientes")).text(),
    ).not.toContain("Oficina");
    expect(
      (await call(app, other, "POST", `/api/fees/charges/${dec.id}/reopen`, {}))
        .status,
    ).toBe(404);
    // reabrir cobrança cancelada volta a receber
    await call(app, cookie2, "POST", `/api/fees/charges/${dec.id}/reopen`, {});
    expect(
      (
        await call(app, cookie2, "POST", `/api/fees/charges/${dec.id}/pay`, {
          amountCents: 150000,
        })
      ).status,
    ).toBe(200);
  });

  it("demonstração fica travada em produção sem a trava explícita", () => {
    expect(demoSeedAllowed({})).toBe(true);
    expect(demoSeedAllowed({ NODE_ENV: "production" })).toBe(false);
    expect(
      demoSeedAllowed({ NODE_ENV: "production", ALLOW_DEMO_SEED: "1" }),
    ).toBe(true);
  });
});
