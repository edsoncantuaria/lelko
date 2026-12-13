import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = 4323;
const dbPath = "/tmp/brivra-screenshots.db";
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
const wait = async () => {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/health`);
      if (res.ok) return;
    } catch {
      /* sobe ainda */
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("servidor não subiu");
};
try {
  await wait();
  const browser = await chromium.launch();
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  await page.goto(`http://127.0.0.1:${port}/`);
  await page.screenshot({ path: "capturas/landing-1440.png" });
  await page.getByLabel("Meu e-mail").fill("capturas@brivra.example.com");
  await page.getByLabel("Minha senha").fill("brivra-exemplo-2026");
  await page.getByRole("button", { name: "Eu entro", exact: true }).click();
  await page.getByRole("heading", { name: "Meu calendário" }).waitFor();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/calendario-1440.png" });
  for (const [nav, file] of [
    ["Meus clientes", "clientes"],
    ["Minhas obrigações", "obrigacoes"],
    ["Meus honorários", "honorarios"],
    ["Meu relatório", "relatorio"],
  ]) {
    await page.getByRole("button", { name: nav }).first().click();
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/${file}-1440.png` });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "calendário" }).last().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/calendario-390.png" });
  await page.getByRole("button", { name: "clientes" }).last().click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/clientes-390.png" });
  await browser.close();
  console.log("capturas gravadas em capturas/");
} finally {
  server.kill("SIGTERM");
}
