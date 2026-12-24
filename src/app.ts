import { isIP } from "node:net";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { z } from "zod";
import { createContext, type AppDeps } from "./context.js";
import { PLANS } from "./domain.js";
import { registerClientes } from "./routes-clientes.js";
import { registerExport } from "./routes-export.js";
import { registerHonorarios } from "./routes-honorarios.js";
import { registerObrigacoes } from "./routes-obrigacoes.js";
import { registerRecibos } from "./routes-recibos.js";
import {
  HttpError,
  hashPassword,
  hashToken,
  id,
  nowIso,
  token,
  verifyPassword,
} from "./util.js";

export type { AppDeps } from "./context.js";

export function createApp(deps: AppDeps) {
  const ctx = createContext(deps);
  const { db, auth, body, paymentEnv, sendMail, now } = ctx;
  const app = new Hono();
  const attempts = new Map<string, { n: number; until: number }>();
  /** Limite simples por IP para rotas sensíveis (forgot/reset). */
  const rateLimit = (key: string, max: number, windowMs = 900e3) => {
    const current = now().getTime();
    const bucket = attempts.get(key);
    if (!bucket || bucket.until <= current) {
      attempts.set(key, { n: 1, until: current + windowMs });
      return;
    }
    if (bucket.n >= max)
      throw new HttpError(
        429,
        "Muitas tentativas. Aguarde alguns minutos e tente de novo.",
      );
    bucket.n++;
  };
  const normalizeIp = (value: string) => {
    const raw = value.trim().replace(/%.*$/, "");
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(raw);
    return mapped ? mapped[1] : raw;
  };
  const isTrustedProxy = (ip: string) => {
    const version = isIP(ip);
    if (version === 4) {
      const [a, b] = ip.split(".").map(Number);
      return (
        a === 10 ||
        a === 127 ||
        (a === 169 && b === 254) ||
        (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168)
      );
    }
    if (version === 6)
      return ip === "::1" || /^f[cd]/i.test(ip) || /^fe[89ab]/i.test(ip);
    return false;
  };
  const clientIp = (c: {
    env?: unknown;
    req: { header: (name: string) => string | undefined };
  }) => {
    const rawRemote = (
      c.env as
        { incoming?: { socket?: { remoteAddress?: string } } } | undefined
    )?.incoming?.socket?.remoteAddress;
    const remote = rawRemote ? normalizeIp(rawRemote) : "";
    const remoteIp = remote && isIP(remote) ? remote : "";
    // Só confia em cabeçalhos de proxy quando a conexão vem de loopback/rede
    // privada (proxy local) ou em requisições sem socket (testes em memória).
    if (!remoteIp || isTrustedProxy(remoteIp)) {
      const forwarded = (c.req.header("x-forwarded-for") ?? "")
        .split(",")
        .map((part) => normalizeIp(part))
        .filter((part) => isIP(part));
      // O proxy confiável acrescenta o IP real à direita; entradas à esquerda
      // podem ter sido forjadas pelo cliente.
      const last = forwarded.at(-1);
      if (last) return last;
      const realIp = normalizeIp(c.req.header("x-real-ip") ?? "");
      if (isIP(realIp)) return realIp;
    }
    return remoteIp || "local";
  };

  app.onError((err, c) => {
    if (err instanceof HttpError)
      return c.json({ error: err.message }, err.status as 400);
    if (err instanceof z.ZodError)
      return c.json(
        {
          error:
            "Confira os campos: " +
            err.issues.map((i) => i.path.join(".")).join(", "),
        },
        400,
      );
    process.stderr.write(String(err) + String.fromCharCode(10));
    return c.json({ error: "Algo falhou aqui dentro. Tente de novo." }, 500);
  });

  app.get("/api/health", (c) => c.json({ ok: true, app: "lelko" }));
  app.get("/api/plans", (c) => c.json({ plans: PLANS }));

  const startSession = (c: never, userId: string) => {
    const session = token();
    db.run(
      "INSERT INTO sessions (token, user_id, expires_at) VALUES (?,?,?)",
      session,
      userId,
      new Date(now().getTime() + 30 * 864e5).toISOString(),
    );
    setCookie(c, "lelko_session", session, {
      httpOnly: true,
      sameSite: "Lax",
      secure: paymentEnv.appUrl.startsWith("https://"),
      path: "/",
      maxAge: 30 * 86400,
    });
  };

  app.post("/api/auth/register", async (c) => {
    const input = await body(
      c,
      z.object({
        firmName: z.string().trim().min(2).max(160),
        name: z.string().trim().min(2).max(120),
        email: z.string().trim().email().max(160),
        password: z.string().min(8).max(200),
      }),
    );
    if (
      db.get("SELECT id FROM users WHERE email = ?", input.email.toLowerCase())
    )
      throw new HttpError(409, "Já existe conta com esse e-mail. Entre nela.");
    const firmId = id("esc");
    const userId = id("usr");
    db.tx(() => {
      db.run(
        "INSERT INTO firms (id, name, plan, created_at) VALUES (?,?, 'essencial', ?)",
        firmId,
        input.firmName,
        nowIso(),
      );
      db.run(
        `INSERT INTO users (id, firm_id, name, email, password_hash, role, created_at)
         VALUES (?,?,?,?,?,'socio',?)`,
        userId,
        firmId,
        input.name,
        input.email.toLowerCase(),
        hashPassword(input.password),
        nowIso(),
      );
    });
    startSession(c as never, userId);
    return c.json({ ok: true }, 201);
  });

  app.post("/api/auth/login", async (c) => {
    const input = await body(
      c,
      z.object({
        email: z.string().trim().email(),
        password: z.string().min(1),
      }),
    );
    const user = db.get<{ id: string; passwordHash: string }>(
      "SELECT id, password_hash AS passwordHash FROM users WHERE email = ? AND active = 1",
      input.email.toLowerCase(),
    );
    if (!user || !verifyPassword(input.password, user.passwordHash))
      throw new HttpError(401, "E-mail ou senha não conferem.");
    startSession(c as never, user.id);
    return c.json({ ok: true });
  });

  app.post("/api/auth/logout", (c) => {
    const cookie = getCookie(c, "lelko_session");
    if (cookie) db.run("DELETE FROM sessions WHERE token = ?", cookie);
    deleteCookie(c, "lelko_session", { path: "/" });
    return c.json({ ok: true });
  });

  app.post("/api/auth/forgot", async (c) => {
    rateLimit(`forgot:${clientIp(c)}`, 5);
    const input = await body(c, z.object({ email: z.string().trim().email() }));
    const user = db.get<{ id: string }>(
      "SELECT id FROM users WHERE email = ?",
      input.email.toLowerCase(),
    );
    if (!user) return c.json({ ok: true });
    const reset = token();
    db.run(
      "INSERT INTO password_resets (token, user_id, expires_at) VALUES (?,?,?)",
      hashToken(reset),
      user.id,
      new Date(now().getTime() + 3600e3).toISOString(),
    );
    await sendMail(
      input.email.toLowerCase(),
      "Recuperar senha no Lelko",
      `Você pediu para recuperar sua senha.\n\nAbra ${paymentEnv.appUrl}/?reset=${reset} em até 1 hora e escolha uma nova senha.\nSe não foi você, ignore este e-mail.`,
    );
    return c.json({ ok: true });
  });

  app.post("/api/auth/reset", async (c) => {
    rateLimit(`reset:${clientIp(c)}`, 5);
    const input = await body(
      c,
      z.object({
        token: z.string().min(10),
        password: z.string().min(8).max(200),
      }),
    );
    const hashed = hashToken(input.token);
    const resetQuery = `SELECT token, user_id AS userId, expires_at AS expiresAt, used
       FROM password_resets WHERE token = ?`;
    type ResetRow = {
      token: string;
      userId: string;
      expiresAt: string;
      used: number;
    };
    let row = db.get<ResetRow>(resetQuery, hashed);
    if (!row) {
      // Compatibilidade com tokens legados gravados em claro (base64url de
      // 32 bytes). Nunca aceita um hash SHA-256 armazenado como se fosse o
      // segredo: o valor em claro só entra se não tiver formato de hash.
      const legacy = db.get<ResetRow>(resetQuery, input.token);
      if (legacy && !/^[0-9a-f]{64}$/i.test(legacy.token)) row = legacy;
    }
    if (!row || row.used || row.expiresAt < now().toISOString())
      throw new HttpError(400, "Esse link de recuperação venceu. Peça outro.");
    db.tx(() => {
      db.run(
        "UPDATE users SET password_hash = ? WHERE id = ?",
        hashPassword(input.password),
        row.userId,
      );
      db.run("UPDATE password_resets SET used = 1 WHERE token = ?", row.token);
      db.run("DELETE FROM sessions WHERE user_id = ?", row.userId);
    });
    return c.json({ ok: true });
  });

  app.get("/api/me", (c) => {
    const me = auth(c);
    return c.json({
      name: me.name,
      email: me.email,
      role: me.role,
      photo: me.photo,
      firmName: me.firmName,
      firmLogo: me.firmLogo,
      plan: me.plan,
      plans: PLANS,
    });
  });

  registerClientes(app, ctx);
  registerObrigacoes(app, ctx);
  registerHonorarios(app, ctx);
  registerRecibos(app, ctx);
  registerExport(app, ctx);
  return app;
}
