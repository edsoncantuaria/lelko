import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import { hashToken } from "../src/util.js";

const now = () => new Date("2026-12-13T12:00:00-03:00");
const headers = (ip: string, cookie = "") => ({
  "Content-Type": "application/json",
  "X-Forwarded-For": ip,
  ...(cookie ? { Cookie: cookie } : {}),
});

async function register(app: ReturnType<typeof createApp>, email: string) {
  const res = await app.request("/api/auth/register", {
    method: "POST",
    headers: headers("10.0.0.1"),
    body: JSON.stringify({
      firmName: "Escritório Seguro",
      name: "Ana Teste",
      email,
      password: "senha-teste-2026",
    }),
  });
  expect(res.status).toBe(201);
  return res.headers.get("set-cookie")!.split(";")[0];
}

describe("segurança de recuperação de senha", () => {
  it("guarda o token apenas como hash, aceita o token enviado e não reutiliza", async () => {
    let sent = "";
    const db = new Db(":memory:");
    const app = createApp({
      db,
      now,
      sendMail: async (_to, _subject, text) => {
        sent = text;
      },
    });
    await register(app, "ana@seguro.example.com");
    const forgot = await app.request("/api/auth/forgot", {
      method: "POST",
      headers: headers("9.9.9.9"),
      body: JSON.stringify({ email: "ana@seguro.example.com" }),
    });
    expect(forgot.status).toBe(200);
    const token = /reset=([A-Za-z0-9_-]+)/.exec(sent)?.[1] ?? "";
    expect(token.length).toBeGreaterThan(20);
    const stored = db.get<{ token: string }>(
      "SELECT token FROM password_resets LIMIT 1",
    )?.token;
    expect(stored).toBe(hashToken(token));
    expect(stored).not.toBe(token);
    const reset = await app.request("/api/auth/reset", {
      method: "POST",
      headers: headers("9.9.9.9"),
      body: JSON.stringify({ token, password: "nova-senha-2026" }),
    });
    expect(reset.status).toBe(200);
    const again = await app.request("/api/auth/reset", {
      method: "POST",
      headers: headers("9.9.9.9"),
      body: JSON.stringify({ token, password: "outra-senha-2026" }),
    });
    expect(again.status).toBe(400);
  });

  it("recusa o hash SHA-256 armazenado usado como token e mantém o token correto", async () => {
    let sent = "";
    const db = new Db(":memory:");
    const app = createApp({
      db,
      now,
      sendMail: async (_to, _subject, text) => {
        sent = text;
      },
    });
    await register(app, "carla@seguro.example.com");
    const forgot = await app.request("/api/auth/forgot", {
      method: "POST",
      headers: headers("8.8.4.4"),
      body: JSON.stringify({ email: "carla@seguro.example.com" }),
    });
    expect(forgot.status).toBe(200);
    const token = /reset=([A-Za-z0-9_-]+)/.exec(sent)?.[1] ?? "";
    const stored = db.get<{ token: string }>(
      "SELECT token FROM password_resets LIMIT 1",
    )?.token;
    expect(stored).toBe(hashToken(token));
    expect(stored).toMatch(/^[0-9a-f]{64}$/);
    const withHash = await app.request("/api/auth/reset", {
      method: "POST",
      headers: headers("8.8.4.4"),
      body: JSON.stringify({ token: stored, password: "senha-hash-2026" }),
    });
    expect(withHash.status).toBe(400);
    const oldLogin = await app.request("/api/auth/login", {
      method: "POST",
      headers: headers("8.8.4.4"),
      body: JSON.stringify({
        email: "carla@seguro.example.com",
        password: "senha-teste-2026",
      }),
    });
    expect(oldLogin.status).toBe(200);
    const reset = await app.request("/api/auth/reset", {
      method: "POST",
      headers: headers("8.8.4.4"),
      body: JSON.stringify({ token, password: "nova-senha-2026" }),
    });
    expect(reset.status).toBe(200);
  });

  it("aceita token legado em claro que não tem formato de hash SHA-256", async () => {
    const db = new Db(":memory:");
    const app = createApp({ db, now });
    await register(app, "bia@seguro.example.com");
    const user = db.get<{ id: string }>(
      "SELECT id FROM users WHERE email = ?",
      "bia@seguro.example.com",
    );
    expect(user).toBeTruthy();
    const legacyToken = randomBytes(32).toString("base64url");
    expect(legacyToken).not.toMatch(/^[0-9a-f]{64}$/i);
    db.run(
      "INSERT INTO password_resets (token, user_id, expires_at) VALUES (?,?,?)",
      legacyToken,
      user!.id,
      new Date(now().getTime() + 3600e3).toISOString(),
    );
    const reset = await app.request("/api/auth/reset", {
      method: "POST",
      headers: headers("7.7.7.7"),
      body: JSON.stringify({
        token: legacyToken,
        password: "nova-senha-legado-2026",
      }),
    });
    expect(reset.status).toBe(200);
    const login = await app.request("/api/auth/login", {
      method: "POST",
      headers: headers("7.7.7.7"),
      body: JSON.stringify({
        email: "bia@seguro.example.com",
        password: "nova-senha-legado-2026",
      }),
    });
    expect(login.status).toBe(200);
  });

  it("ignora X-Forwarded-For forjado fora de proxy confiável", async () => {
    const db = new Db(":memory:");
    const app = createApp({ db, now });
    const env = { incoming: { socket: { remoteAddress: "203.0.113.9" } } };
    const email = { email: "ninguem@seguro.example.com" };
    for (let i = 0; i < 5; i++) {
      const res = await app.request(
        "/api/auth/forgot",
        {
          method: "POST",
          headers: {
            ...headers(`10.0.0.${i + 1}`),
            "Content-Type": "application/json",
          },
          body: JSON.stringify(email),
        },
        env,
      );
      expect(res.status).toBe(200);
    }
    const blocked = await app.request(
      "/api/auth/forgot",
      {
        method: "POST",
        headers: {
          ...headers("10.0.0.99"),
          "Content-Type": "application/json",
        },
        body: JSON.stringify(email),
      },
      env,
    );
    expect(blocked.status).toBe(429);
  });

  it("limita tentativas por IP em forgot e reset", async () => {
    const app = createApp({ db: new Db(":memory:"), now });
    const email = { email: "ninguem@seguro.example.com" };
    for (let i = 0; i < 5; i++) {
      const res = await app.request("/api/auth/forgot", {
        method: "POST",
        headers: headers("1.2.3.4"),
        body: JSON.stringify(email),
      });
      expect(res.status).toBe(200);
    }
    const blocked = await app.request("/api/auth/forgot", {
      method: "POST",
      headers: headers("1.2.3.4"),
      body: JSON.stringify(email),
    });
    expect(blocked.status).toBe(429);
    const otherIp = await app.request("/api/auth/forgot", {
      method: "POST",
      headers: headers("5.6.7.8"),
      body: JSON.stringify(email),
    });
    expect(otherIp.status).toBe(200);
    const body = { token: "token-invalido-123", password: "nova-senha-2026" };
    for (let i = 0; i < 5; i++) {
      const res = await app.request("/api/auth/reset", {
        method: "POST",
        headers: headers("2.2.2.2"),
        body: JSON.stringify(body),
      });
      expect(res.status).toBe(400);
    }
    const resetBlocked = await app.request("/api/auth/reset", {
      method: "POST",
      headers: headers("2.2.2.2"),
      body: JSON.stringify(body),
    });
    expect(resetBlocked.status).toBe(429);
  });
});
