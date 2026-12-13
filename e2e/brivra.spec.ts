import { expect, test } from "@playwright/test";

test("fluxo completo do escritório em 1440 e 390", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Vencimentos, entregas/ }),
  ).toBeVisible();
  await page.getByLabel("E-mail").fill("capturas@brivra.example.com");
  await page.getByLabel("Senha").fill("brivra-exemplo-2026");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Calendário" })).toBeVisible();
  // Sem dia selecionado o calendário ocupa a largura toda: o painel do dia vira drawer.
  await expect(page.getByText("Vencimentos do dia").first()).toHaveCount(0);
  await page.locator(".day:has(.due-count)").first().click();
  await expect(page.getByText("Vencimentos do dia").first()).toBeVisible();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Fechar" })
    .click();
  await expect(page.getByText("Vencimentos do dia").first()).toHaveCount(0);

  // "Gerar obrigações" saiu da barra e foi para o menu "..." da competência.
  await page
    .locator(".competence-bar")
    .getByRole("button", { name: "…" })
    .click();
  await expect(
    page.getByRole("menuitem", { name: "Gerar obrigações da competência" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .locator(".competence-bar")
    .getByRole("button", { name: "…" })
    .click();

  // Alertas de validade: badge de contagem, filtro e ação "Ver cliente" por linha.
  await expect(
    page.getByRole("heading", { name: /Alertas de validade/ }),
  ).toBeVisible();
  await page
    .locator(".filter-chips")
    .getByRole("button", { name: "Vencidas" })
    .click();
  await page
    .locator(".filter-chips")
    .getByRole("button", { name: "Todos" })
    .click();
  await page.getByRole("button", { name: "Ver cliente" }).first().click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.locator(".modal-backdrop").click({ position: { x: 5, y: 5 } });

  await page.getByRole("button", { name: "Clientes" }).first().click();
  await expect(
    page.getByText("Padaria Trigo Exemplo LTDA").first(),
  ).toBeVisible();
  await expect(page.getByText("Certificados digitais").first()).toBeVisible();
  await page.getByRole("button", { name: "Cadastrar cliente" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Razão social / nome").fill("Empresa E2E LTDA");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Empresa E2E LTDA").first()).toBeVisible();

  await page.getByRole("button", { name: "Obrigações" }).first().click();
  await expect(page.getByText("DAS — Simples Nacional").first()).toBeVisible();

  await page.getByRole("button", { name: "Tarefas" }).first().click();
  await expect(
    page.getByText("Fechar o faturamento do mês").first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Documentos" }).first().click();
  await expect(
    page.getByText("notas-de-saida-exemplo.pdf").first(),
  ).toBeVisible();

  await page.getByRole("button", { name: "Honorários" }).first().click();
  await expect(page.getByText("Contratos mensais").first()).toBeVisible();

  await page.getByRole("button", { name: "Certidões" }).first().click();
  await expect(page.getByText("CND-FEDERAL-1").first()).toBeVisible();

  await page.getByRole("button", { name: "Relatório" }).first().click();
  await expect(page.getByText("Por cliente").first()).toBeVisible();

  await page.getByRole("button", { name: "Plano" }).first().click();
  await expect(page.getByText("Plano atual").first()).toBeVisible();
  await page.getByRole("button", { name: "Gerar cobrança" }).click();
  await expect(page.getByText(/não configurado/).first()).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "calendário" }).last().click();
  await expect(page.getByRole("heading", { name: "Calendário" })).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // 401 do /api/me sem sessão e 503 do provedor não configurado são respostas esperadas.
  expect(errors.filter((e) => !/401|503/.test(e))).toEqual([]);
});
