import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "senha-e2e-2026";

const nav = (page: Page, name: string) =>
  page.locator(".side .item", { hasText: new RegExp(`^\\s*${name}`) }).click();

async function registerFresh(page: Page, firm: string) {
  const email = `cad+${Date.now()}-${Math.random().toString(36).slice(2, 7)}@lelko.test`;
  await page.goto("/");
  await page
    .getByRole("button", { name: "Criar o escritório" })
    .first()
    .click();
  await page.getByLabel("Nome do escritório").fill(firm);
  await page.getByLabel("Nome do responsável").fill("Ana Teste");
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Nova senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Criar o escritório" }).click();
  await expect(
    page.getByRole("heading", { name: "Mesa de competência" }),
  ).toBeVisible();
  return email;
}

async function loginDemo(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: "Entrar", exact: true })
    .first()
    .click();
  await page
    .getByLabel("E-mail", { exact: true })
    .fill("capturas@lelko.example.com");
  await page.getByLabel("Senha", { exact: true }).fill("lelko-exemplo-2026");
  await page.getByRole("button", { name: "Entrar na mesa" }).click();
  await expect(
    page.getByRole("heading", { name: "Mesa de competência" }),
  ).toBeVisible();
}

test("CTA em seleção vazia abre cadastro por cima e seleciona o cliente criado", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await registerFresh(page, "Escritório CTA");
  await nav(page, "Tarefas");
  await page.getByRole("button", { name: "Nova tarefa" }).first().click();
  let dialog = page.locator(".dialog").last();
  await dialog.locator("#f-title").fill("Conferir DAS");
  await dialog
    .getByRole("button", { name: /Cadastrar cliente/ })
    .first()
    .click();
  const child = page.locator(".dialog").last();
  await expect(
    child.getByRole("heading", { name: "Cadastrar cliente" }),
  ).toBeVisible();
  await child.getByLabel("Razão social / nome").fill("Oficina CTA LTDA");
  await child.getByLabel("CNPJ ou CPF").fill("11222333000181");
  await child.getByLabel("Telefone").fill("11987654321");
  await child.getByLabel("Telefone").press("Tab");
  await expect(child.getByLabel("Telefone")).toHaveValue("(11) 98765-4321");
  await child.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Oficina CTA LTDA cadastrado.")).toBeVisible();

  await expect(page.locator(".dialog")).toHaveCount(1);
  dialog = page.locator(".dialog").last();
  await expect(dialog.locator("#f-title")).toHaveValue("Conferir DAS");
  await expect(dialog.getByRole("combobox", { name: "Cliente" })).toContainText(
    "Oficina CTA LTDA",
  );
  await dialog.getByRole("button", { name: "Prazo", exact: true }).click();
  await page
    .locator(".popover .days button:not(.out)", {
      hasText: /^\s*27\s*$/,
    })
    .click();
  await dialog.getByRole("button", { name: "Salvar" }).click();
  await expect(
    page.getByRole("row", { name: /Conferir DAS/ }).first(),
  ).toBeVisible();

  // contato com dígitos limpos na ficha do cliente
  await nav(page, "Clientes");
  await page.getByRole("button", { name: "Oficina CTA LTDA" }).click();
  const drawer = page.locator(".drawer");
  await expect(drawer).toBeVisible();
  await expect(drawer.locator('a[href="tel:+5511987654321"]')).toBeVisible();
  await expect(
    drawer.locator('a[href="https://wa.me/5511987654321"]'),
  ).toBeVisible();
});

test("Esc fecha só a camada do topo", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await registerFresh(page, "Escritório Esc");
  await nav(page, "Tarefas");
  await page.getByRole("button", { name: "Nova tarefa" }).first().click();
  const dialog = page.locator(".dialog").last();
  await dialog.locator("#f-title").fill("Manter texto");
  await dialog.getByRole("button", { name: "Prazo", exact: true }).click();
  await expect(page.locator(".popover")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".popover")).toHaveCount(0);
  await expect(page.locator(".dialog")).toHaveCount(1);
  await expect(dialog.locator("#f-title")).toHaveValue("Manter texto");

  await dialog
    .getByRole("button", { name: /Cadastrar cliente/ })
    .first()
    .click();
  await expect(page.locator(".dialog")).toHaveCount(2);
  await page.keyboard.press("Escape");
  await expect(page.locator(".dialog")).toHaveCount(1);
  await expect(page.locator(".dialog").last().locator("#f-title")).toHaveValue(
    "Manter texto",
  );
  await page.keyboard.press("Escape");
  await expect(page.locator(".dialog")).toHaveCount(0);
});

test("Esc fecha modal sobre a gaveta sem fechar a gaveta", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginDemo(page);
  await nav(page, "Clientes");
  await page
    .getByRole("button", { name: "Padaria Trigo Exemplo LTDA" })
    .first()
    .click();
  const drawer = page.locator(".drawer");
  await expect(drawer).toBeVisible();
  await drawer.getByRole("button", { name: "Editar" }).click();
  await expect(page.locator(".dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".dialog")).toHaveCount(0);
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
});

test("abas separam seções; cadastros saem do topo e não há formulário no rodapé", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginDemo(page);

  for (const [view, button] of [
    ["Tarefas", "Nova tarefa"],
    ["Documentos", "Anexar documento"],
    ["Clientes", "Cadastrar cliente"],
    ["Certidões", "Registrar certidão"],
    ["Certificados", "Registrar certificado"],
  ] as const) {
    await nav(page, view);
    await expect(
      page.locator(".page-head").getByRole("button", { name: button }).first(),
    ).toBeVisible();
    await expect(page.locator("main form")).toHaveCount(0);
  }

  await nav(page, "Honorários");
  const feeTabs = page.locator('[role="tablist"] [role="tab"]');
  await expect(feeTabs).toHaveCount(3);
  await page.getByRole("tab", { name: /Contratos/ }).click();
  await expect(page.locator("#panel-contracts")).toBeVisible();
  await expect(page.locator("#panel-charges")).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: /Recibos/ })).toHaveAttribute(
    "aria-selected",
    "true",
  );

  await nav(page, "Relatório");
  const repTabs = page.locator('[role="tablist"] [role="tab"]');
  await expect(repTabs).toHaveCount(4);
  await expect(page.locator("#rep-panel-clients")).toBeVisible();
  await page.getByRole("tab", { name: "Honorários" }).click();
  await expect(page.locator("#rep-panel-fees")).toBeVisible();
  await expect(page.locator("#rep-panel-clients")).toBeHidden();
  await page.keyboard.press("ArrowRight");
  await expect(
    page.getByRole("tab", { name: /Validades|Válidas|Validity/ }),
  ).toHaveAttribute("aria-selected", "true");

  await page.locator(".side .firm").click();
  await page.getByRole("menuitem", { name: "Plano e cobrança" }).click();
  await expect(page.locator("#acc-panel-plan")).toBeVisible();
  await page.getByRole("tab", { name: "Equipe" }).click();
  await page.getByRole("button", { name: "Adicionar usuário" }).click();
  await expect(
    page.getByRole("heading", { name: "Adicionar usuário" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("tab", { name: "Escritório" }).click();
  await page.getByRole("button", { name: "Editar", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Editar escritório" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await nav(page, "Clientes");
  await page
    .getByRole("button", { name: "Padaria Trigo Exemplo LTDA" })
    .first()
    .click();
  const drawer = page.locator(".drawer");
  await expect(drawer.locator('[role="tab"]')).toHaveCount(5);
  await expect(drawer.locator('a[href^="mailto:"]')).toBeVisible();
  await drawer.getByRole("tab", { name: /Obrigações/ }).click();
  await expect(
    drawer.getByRole("button", { name: "Nova obrigação" }),
  ).toBeVisible();
  await drawer.getByRole("tab", { name: /Documentos/ }).click();
  await expect(
    drawer.getByRole("button", { name: "Anexar documento" }),
  ).toBeVisible();
  await drawer.getByRole("tab", { name: /Validades/ }).click();
  await expect(
    drawer.getByRole("button", { name: "Registrar certidão" }),
  ).toBeVisible();
  await expect(
    drawer.getByRole("button", { name: "Registrar certificado" }),
  ).toBeVisible();
});

test("no celular as seleções abrem dentro da tela e acima da barra inferior", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginDemo(page);
  await page.locator(".topbar app-date button").click();
  const compPop = page.locator(".popover");
  await expect(compPop).toBeVisible();
  const compBox = await compPop.boundingBox();
  expect(compBox).not.toBeNull();
  expect(compBox!.x).toBeGreaterThanOrEqual(0);
  expect(compBox!.y).toBeGreaterThanOrEqual(0);
  expect(compBox!.x + compBox!.width).toBeLessThanOrEqual(390.5);
  expect(compBox!.y + compBox!.height).toBeLessThanOrEqual(844.5);
  await page.keyboard.press("Escape");
  await expect(compPop).toHaveCount(0);

  await page
    .locator(".bottom")
    .getByRole("button", { name: "Tarefas" })
    .click();
  await page.getByRole("button", { name: "Nova tarefa" }).first().click();
  const dialog = page.locator(".dialog").last();
  await dialog.getByRole("combobox", { name: "Cliente" }).click();
  const pop = page.locator(".popover");
  await expect(pop).toBeVisible();
  const box = await pop.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390.5);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844.5);
  const aboveBar = await page.evaluate(
    ([px, py]) => {
      const el = document.elementFromPoint(px, py);
      return !!el?.closest(".popover") && !el?.closest(".bottom");
    },
    [box!.x + box!.width / 2, box!.y + box!.height - 6],
  );
  expect(aboveBar).toBe(true);
  await page.keyboard.press("Escape");
  await expect(pop).toHaveCount(0);
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");

  await page.locator(".bottom").getByRole("button", { name: "Mais" }).click();
  await expect(page.locator(".sheet")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".sheet")).toHaveCount(0);
});

test("falha de rede não desloga e 401 leva ao login", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.route("**/api/me", (route) => route.abort());
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Não foi possível carregar agora" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tentar de novo" }),
  ).toBeVisible();
  await page.unroute("**/api/me");
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Cada competência fecha com",
  );

  await loginDemo(page);
  await page.route("**/api/clients", (route) => route.abort());
  await page
    .getByRole("button", { name: /Gerar obrigações de/ })
    .first()
    .click();
  await expect(page.locator(".data-error")).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Mesa de competência" }),
  ).toBeVisible();
  await expect(page.locator(".side")).toBeVisible();
  await page.unroute("**/api/clients");
  await page.locator(".data-error").getByRole("button").click();
  await expect(page.locator(".data-error")).toHaveCount(0);

  await page.route("**/api/obligations/generate", (route) =>
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ error: "Sua sessão venceu. Entre de novo." }),
    }),
  );
  await page
    .getByRole("button", { name: /Gerar obrigações de/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "Entrar no escritório" }),
  ).toBeVisible();
  await expect(page.locator(".side")).toHaveCount(0);
});
