import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = 4323;
const dbPath = "/tmp/lelko-screenshots.db";
rmSync(dbPath, { force: true });
mkdirSync("capturas", { recursive: true });
const server = spawn("node", ["dist/main.js"], {
  env: {
    ...process.env,
    PORT: String(port),
    DATABASE_PATH: dbPath,
    SEED_DEMO: "1",
  },
  stdio: "inherit",
});
const base = `http://127.0.0.1:${port}`;
const wait = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return;
    } catch {
      /* sobe ainda */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("servidor não subiu");
};
const settle = (page) => page.waitForTimeout(900);
const nav = (page, name) =>
  page.locator(".side .item", { hasText: new RegExp(`^\\s*${name}`) }).click();

try {
  await wait();
  const browser = await chromium.launch();
  const context = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 1440, height: 900 },
  });
  const page = await context.newPage();

  // landing: topo, prova por regime e planos
  await page.goto(base);
  await settle(page);
  await page.screenshot({ path: "capturas/landing-1440.png" });
  await page.screenshot({
    path: "web/src/assets/og.png",
    clip: { x: 0, y: 0, width: 1200, height: 630 },
  });
  await page.locator("#prova").scrollIntoViewIfNeeded();
  await page.getByRole("tab", { name: "Lucro Presumido" }).click();
  await page.getByRole("button", { name: "Entregar" }).nth(0).click();
  await page.getByRole("button", { name: "Entregar" }).nth(0).click();
  await settle(page);
  await page
    .locator("#prova")
    .screenshot({ path: "capturas/landing-prova-1440.png" });
  await page.locator("#planos").scrollIntoViewIfNeeded();
  await settle(page);
  await page
    .locator("#planos")
    .screenshot({ path: "capturas/landing-planos-1440.png" });

  // login
  await page.evaluate(() => window.scrollTo(0, 0));
  await page
    .getByRole("button", { name: "Entrar", exact: true })
    .first()
    .click();
  await settle(page);
  await page.screenshot({ path: "capturas/login-1440.png" });
  await page
    .getByLabel("E-mail", { exact: true })
    .fill("capturas@lelko.example.com");
  await page.getByLabel("Senha", { exact: true }).fill("lelko-exemplo-2026");
  await page.getByRole("button", { name: "Entrar na mesa" }).click();
  await page.getByRole("heading", { name: "Mesa de competência" }).waitFor();
  await settle(page);
  await page.screenshot({ path: "capturas/sistema-mesa-1440.png" });
  for (const [label, file] of [
    ["Calendário", "calendario"],
    ["Clientes", "clientes"],
    ["Honorários", "honorarios"],
    ["Relatório", "relatorio"],
  ]) {
    await nav(page, label);
    await settle(page);
    await page.screenshot({ path: `capturas/sistema-${file}-1440.png` });
  }

  // celular 390
  const mobile = await browser.newContext({
    locale: "pt-BR",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  });
  const m = await mobile.newPage();
  await m.goto(base);
  await settle(m);
  await m.screenshot({ path: "capturas/landing-390.png" });
  await m.getByRole("button", { name: "Entrar", exact: true }).first().click();
  await m
    .getByLabel("E-mail", { exact: true })
    .fill("capturas@lelko.example.com");
  await m.getByLabel("Senha", { exact: true }).fill("lelko-exemplo-2026");
  await m.getByRole("button", { name: "Entrar na mesa" }).click();
  await m.getByRole("heading", { name: "Mesa de competência" }).waitFor();
  await settle(m);
  await m.screenshot({ path: "capturas/sistema-mesa-390.png" });
  for (const [label, file] of [
    ["Clientes", "clientes"],
    ["Calendário", "calendario"],
  ]) {
    await m.locator(".bottom").getByRole("button", { name: label }).click();
    await settle(m);
    await m.screenshot({ path: `capturas/sistema-${file}-390.png` });
  }

  // ícone PWA a partir do SVG do selo
  const icon = await browser.newPage({ viewport: { width: 192, height: 192 } });
  await icon.setContent(
    `<body style="margin:0;background:transparent">${readFileSync("web/src/assets/favicon.svg", "utf8").replace("<svg ", '<svg width="192" height="192" ')}</body>`,
  );
  await icon.screenshot({
    path: "web/src/assets/icon-192.png",
    omitBackground: true,
  });
  await browser.close();
  console.log("capturas gravadas em capturas/");
} finally {
  server.kill("SIGTERM");
}
