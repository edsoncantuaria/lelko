import { expect, test } from "@playwright/test";

test("fluxo completo do escritório em 1440 e 390", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /vencimentos, minhas entregas/ }),
  ).toBeVisible();
  await page.getByLabel("Meu e-mail").fill("capturas@brivra.example.com");
  await page.getByLabel("Minha senha").fill("brivra-exemplo-2026");
  await page.getByRole("button", { name: "Eu entro", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Meu calendário" }),
  ).toBeVisible();
  await expect(page.getByText("Vencimentos do dia").first()).toBeVisible();

  await page.getByRole("button", { name: "Meus clientes" }).first().click();
  await expect(
    page.getByText("Padaria Trigo Exemplo LTDA").first(),
  ).toBeVisible();
  await expect(
    page.getByText("Meus certificados digitais").first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Eu cadastro um cliente" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Razão social / nome").fill("Empresa E2E LTDA");
  await page.getByRole("button", { name: "Eu salvo" }).click();
  await expect(page.getByText("Empresa E2E LTDA").first()).toBeVisible();

  await page.getByRole("button", { name: "Minhas obrigações" }).first().click();
  await expect(page.getByText("DAS — Simples Nacional").first()).toBeVisible();

  await page.getByRole("button", { name: "Minhas tarefas" }).first().click();
  await expect(
    page.getByText("Fechar o faturamento do mês").first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Meus documentos" }).first().click();
  await expect(
    page.getByText("notas-de-saida-exemplo.pdf").first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Meus honorários" }).first().click();
  await expect(page.getByText("Meus contratos mensais").first()).toBeVisible();

  await page.getByRole("button", { name: "Minhas certidões" }).first().click();
  await expect(page.getByText("CND-FEDERAL-1").first()).toBeVisible();

  await page.getByRole("button", { name: "Meu relatório" }).first().click();
  await expect(page.getByText("Por cliente").first()).toBeVisible();

  await page.getByRole("button", { name: "Meu plano" }).first().click();
  await expect(page.getByText("Meu plano atual").first()).toBeVisible();
  await page.getByRole("button", { name: "Eu gero a cobrança" }).click();
  await expect(page.getByText(/não está configurado/).first()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "calendário" }).last().click();
  await expect(
    page.getByRole("heading", { name: "Meu calendário" }),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // 401 do /api/me sem sessão e 503 do provedor não configurado são respostas esperadas.
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
});
