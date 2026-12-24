import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";

const now = () => new Date("2026-12-13T12:00:00-03:00");
const headers = (cookie: string) => ({
  "Content-Type": "application/json",
  Cookie: cookie,
});
const call = (
  app: ReturnType<typeof createApp>,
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

async function register(app: ReturnType<typeof createApp>) {
  const res = await app.request("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      firmName: "Escritório Cadastro",
      name: "Ana Teste",
      email: "ana@cadastro.example.com",
      password: "senha-teste-2026",
    }),
  });
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")!.split(";")[0];
}

describe("cadastros: busca, edição e validação de datas", () => {
  it("busca cliente por documento sem máscara e bloqueia duplicado formatado", async () => {
    const app = createApp({ db: new Db(":memory:"), now });
    const cookie = await register(app);
    const created = await call(app, cookie, "POST", "/api/clients", {
      name: "Oficina Cadastro LTDA",
      document: "11.222.333/0001-81",
    });
    expect(created.status).toBe(201);
    const found = (await (
      await call(app, cookie, "GET", "/api/clients?q=11222333000181")
    ).json()) as { clients: { name: string }[] };
    expect(found.clients).toHaveLength(1);
    expect(found.clients[0].name).toBe("Oficina Cadastro LTDA");
    const duplicate = await call(app, cookie, "POST", "/api/clients", {
      name: "Outra",
      document: "11222333000181",
    });
    expect(duplicate.status).toBe(409);
    const list = (await (
      await call(app, cookie, "GET", "/api/clients")
    ).json()) as { clients: { id: string }[] };
    const impossible = await call(app, cookie, "POST", "/api/obligations", {
      clientId: list.clients[0].id,
      code: "X",
      name: "Teste",
      competence: "2026-12",
      dueDate: "2026-02-31",
    });
    expect(impossible.status).toBe(400);
  });

  it("edita certidão, certificado e documento preservando o anexo", async () => {
    const pdf = "data:application/pdf;base64,JVBERi0xLjQKJUVPRgo=";
    const app = createApp({ db: new Db(":memory:"), now });
    const cookie = await register(app);
    const client = (await (
      await call(app, cookie, "POST", "/api/clients", {
        name: "Clínica Edição LTDA",
      })
    ).json()) as { id: string };
    const cert = (await (
      await call(app, cookie, "POST", "/api/certificates", {
        clientId: client.id,
        kind: "A1",
        issuer: "AC Antiga",
        issuedAt: "2026-01-01",
        expiresAt: "2026-12-31",
      })
    ).json()) as { id: string };
    const badCert = await call(app, cookie, "POST", "/api/certificates", {
      clientId: client.id,
      kind: "A1",
      issuedAt: "2026-12-31",
      expiresAt: "2026-01-01",
    });
    expect(badCert.status).toBe(400);
    expect(
      (
        await call(app, cookie, "PUT", `/api/certificates/${cert.id}`, {
          clientId: client.id,
          kind: "A3",
          issuer: "AC Nova",
          issuedAt: "2026-01-01",
          expiresAt: "2027-01-31",
        })
      ).status,
    ).toBe(200);
    const certs = (await (
      await call(app, cookie, "GET", "/api/certificates")
    ).json()) as { certificates: { kind: string; issuer: string }[] };
    expect(certs.certificates[0]).toMatchObject({
      kind: "A3",
      issuer: "AC Nova",
    });

    const ctd = (await (
      await call(app, cookie, "POST", "/api/certidoes", {
        clientId: client.id,
        kind: "federal",
        number: "CND-1",
        expiresAt: "2026-12-30",
        data: pdf,
        dataName: "cnd.pdf",
      })
    ).json()) as { id: string };
    expect(
      (
        await call(app, cookie, "PUT", `/api/certidoes/${ctd.id}`, {
          clientId: client.id,
          kind: "fgts",
          number: "CND-2",
          expiresAt: "2027-01-15",
        })
      ).status,
    ).toBe(200);
    const ctds = (await (
      await call(app, cookie, "GET", "/api/certidoes")
    ).json()) as {
      certidoes: { kind: string; number: string; dataSize: number }[];
    };
    expect(ctds.certidoes[0]).toMatchObject({
      kind: "fgts",
      number: "CND-2",
      dataSize: pdf.length,
    });

    const doc = (await (
      await call(app, cookie, "POST", "/api/documents", {
        clientId: client.id,
        name: "notas.pdf",
        data: pdf,
      })
    ).json()) as { id: string };
    expect(
      (
        await call(app, cookie, "PUT", `/api/documents/${doc.id}`, {
          clientId: client.id,
          name: "notas-revisadas.pdf",
          category: "contabil",
          competence: "2026-11",
        })
      ).status,
    ).toBe(200);
    const download = (await (
      await call(app, cookie, "GET", `/api/documents/${doc.id}/download`)
    ).json()) as { name: string; data: string };
    expect(download).toEqual({ name: "notas-revisadas.pdf", data: pdf });
  });
});
