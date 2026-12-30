import { expect, test, type Page } from "@playwright/test";

const PASSWORD = "senha-e2e-2026";

async function pickDate(page: Page, label: string, day: string) {
  await page
    .getByRole("dialog")
    .getByRole("button", { name: label, exact: true })
    .click();
  await page
    .locator(".popover .days button:not(.out)", {
      hasText: new RegExp(`^\\s*${day}\\s*$`),
    })
    .click();
}
async function choose(page: Page, label: string, option: string) {
  await page.getByRole("dialog").getByRole("combobox", { name: label }).click();
  await page.getByRole("option", { name: option }).click();
}
async function register(page: Page, firm: string, email: string) {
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
}
const nav = (page: Page, name: string) =>
  page.locator(".side .item", { hasText: new RegExp(`^\\s*${name}`) }).click();
const signOut = async (page: Page) => {
  await page.locator(".side .firm").click();
  await page.getByRole("menuitem", { name: "Sair" }).click();
};
const row = (page: Page, text: RegExp | string) =>
  page.getByRole("row", { name: text }).first();

test("landing: idiomas por bandeira e prova por regime", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Cada competência fecha com",
  );
  await page
    .getByRole("button", { name: "English (United States)" })
    .first()
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Every period closes with a",
  );
  await page.getByRole("button", { name: "Español (España)" }).first().click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Cada período cierra con",
  );
  await page
    .getByRole("button", { name: "Português (Brasil)" })
    .first()
    .click();
  await page.getByRole("tab", { name: "Lucro Real" }).click();
  await page.getByRole("button", { name: "Entregar" }).first().click();
  await expect(page.locator(".proof .stamp")).toBeVisible();
  await expect(page.locator(".proof .foot")).toContainText("1");
});

test("fluxo completo com dado criado na tela, relogar e isolamento", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.setViewportSize({ width: 1440, height: 900 });
  const email = `e2e+${Date.now()}@lelko.test`;
  await register(page, "Escritório E2E", email);
  await expect(page.getByText("Nenhum cliente cadastrado ainda")).toBeVisible();

  // cliente → toast acionável gera as obrigações da competência
  await page.getByRole("button", { name: "Cadastrar cliente" }).click();
  await page.getByRole("button", { name: "Cadastrar cliente" }).first().click();
  await page.getByLabel("Razão social / nome").fill("Cliente Fluxo LTDA");
  await page.getByLabel("CNPJ ou CPF").fill("11222333000181");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Cliente Fluxo LTDA cadastrado.")).toBeVisible();
  await page
    .getByRole("button", { name: /Gerar obrigações de/ })
    .first()
    .click();
  await expect(page.getByText(/obrigações geradas/)).toBeVisible();

  // obrigação: entregar com protocolo, remarcar, cancelar
  await nav(page, "Mesa");
  await expect(row(page, /DAS — Simples Nacional/)).toBeVisible();
  await row(page, /DAS — Simples Nacional/)
    .getByRole("button", { name: "Entregar" })
    .click();
  await page.getByLabel("Protocolo").fill("REC-E2E-1");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Entregar" })
    .click();
  await expect(row(page, /DAS — Simples Nacional/)).toContainText("REC-E2E-1");
  await expect(row(page, /DAS — Simples Nacional/)).toContainText(/Entregue/);
  await row(page, /DCTFWeb/)
    .getByRole("button", { name: "Mais ações" })
    .click();
  await page.getByRole("menuitem", { name: "Remarcar" }).click();
  await pickDate(page, "Novo vencimento", "28");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remarcar" })
    .click();
  await expect(page.getByText("Vencimento remarcado.")).toBeVisible();
  await row(page, /EFD-Reinf/)
    .getByRole("button", { name: "Mais ações" })
    .click();
  await page.getByRole("menuitem", { name: "Cancelar obrigação" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cancelar obrigação" })
    .click();
  await expect(row(page, /EFD-Reinf/)).toContainText("Cancelada");
  await expect(page.locator(".stats").first()).toContainText("1");

  // tarefa: criar → remarcar → concluir; outra → cancelar
  await nav(page, "Tarefas");
  await page.getByRole("button", { name: "Nova tarefa" }).first().click();
  await page.locator("#f-title").fill("Conferir folha");
  await choose(page, "Cliente", "Cliente Fluxo LTDA");
  await pickDate(page, "Prazo", "27");
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(row(page, /Conferir folha/)).toBeVisible();
  await row(page, /Conferir folha/)
    .getByRole("button", { name: "Mais ações" })
    .click();
  await page.getByRole("menuitem", { name: "Remarcar" }).click();
  await pickDate(page, "Novo vencimento", "29");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Remarcar" })
    .click();
  await row(page, /Conferir folha/)
    .getByRole("button", { name: "Concluir" })
    .click();
  await page.getByRole("button", { name: "Concluídas" }).click();
  await expect(row(page, /Conferir folha/)).toContainText("Concluída");
  await page.getByRole("button", { name: "Nova tarefa" }).first().click();
  await page.locator("#f-title").fill("Tarefa descartável");
  await pickDate(page, "Prazo", "20");
  await page.getByRole("button", { name: "Salvar" }).click();
  await page.getByRole("button", { name: "Abertas" }).click();
  await row(page, /Tarefa descartável/)
    .getByRole("button", { name: "Mais ações" })
    .click();
  await page.getByRole("menuitem", { name: "Cancelar tarefa" }).click();
  await page
    .getByRole("alertdialog")
    .getByRole("button", { name: "Cancelar tarefa" })
    .click();
  await page.getByRole("button", { name: "Canceladas" }).click();
  await expect(row(page, /Tarefa descartável/)).toContainText("Cancelada");

  // honorários: contrato → gerar → receber parcial → recibo → cancelar cobrança
  await nav(page, "Honorários");
  await page.getByRole("button", { name: "Novo contrato" }).click();
  await choose(page, "Cliente", "Cliente Fluxo LTDA");
  await page.getByLabel("Valor mensal").fill("1000,00");
  await page.getByRole("button", { name: "Salvar" }).click();
  await page.getByRole("button", { name: /Gerar honorários de/ }).click();
  await expect(row(page, /Cliente Fluxo LTDA.*1\.000,00/)).toBeVisible();
  await row(page, /Cliente Fluxo LTDA.*1\.000,00/)
    .getByRole("button", { name: "Receber" })
    .click();
  await page.getByLabel("Valor recebido").fill("400,00");
  await page.getByRole("button", { name: "Registrar recebimento" }).click();
  await expect(page.getByText("Recebimento parcial registrado.")).toBeVisible();
  await page.getByRole("tab", { name: /Recibos/ }).click();
  const receiptRow = page
    .locator("h2", { hasText: "Recibos" })
    .locator("xpath=following::tr[2]");
  await expect(receiptRow).toContainText("400,00");
  const [receipt] = await Promise.all([
    page.waitForEvent("popup"),
    receiptRow.getByRole("button", { name: "Abrir recibo" }).click(),
  ]);
  await expect(receipt.locator("body")).toContainText("Cliente Fluxo LTDA");
  await receipt.close();
  await page.getByRole("tab", { name: /Cobranças/ }).click();
  await row(page, /Cliente Fluxo LTDA.*1\.000,00/)
    .getByRole("button", { name: "Mais ações" })
    .click();
  await page.getByRole("menuitem", { name: "Cancelar cobrança" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancelar cobrança" })
    .click();
  await expect(row(page, /Cliente Fluxo LTDA.*1\.000,00/)).toContainText(
    "Cancelada",
  );
  await page.getByRole("tab", { name: /Recibos/ }).click();
  await expect(
    page.locator("tbody tr", { hasText: "400,00" }).last(),
  ).toBeVisible();

  // relatório reflete tudo e exporta CSV
  await nav(page, "Relatório");
  await expect(row(page, /Cliente Fluxo LTDA/).first()).toBeVisible();
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page
      .locator(".exports")
      .getByRole("button", { name: "Obrigações" })
      .click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/lelko-obrigacoes/);

  // relogar persiste; outro escritório não enxerga nada
  await signOut(page);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Cada competência",
  );
  await page
    .getByRole("button", { name: "Entrar", exact: true })
    .first()
    .click();
  await page.getByLabel("E-mail", { exact: true }).fill(email);
  await page.getByLabel("Senha", { exact: true }).fill(PASSWORD);
  await page.getByRole("button", { name: "Entrar na mesa" }).click();
  await nav(page, "Clientes");
  await expect(
    page.getByRole("button", { name: "Cliente Fluxo LTDA" }).first(),
  ).toBeVisible();
  await signOut(page);
  await register(page, "Outro Escritório", `outro+${Date.now()}@lelko.test`);
  await nav(page, "Clientes");
  await expect(page.getByText("Nenhum cliente na carteira")).toBeVisible();

  // celular 390: barra inferior, sem rolagem horizontal
  await page.setViewportSize({ width: 390, height: 844 });
  await page
    .locator(".bottom")
    .getByRole("button", { name: "Tarefas" })
    .click();
  await expect(page.getByRole("heading", { name: "Tarefas" })).toBeVisible();
  await page.locator(".bottom").getByRole("button", { name: "Mais" }).click();
  await expect(page.getByRole("button", { name: "Honorários" })).toBeVisible();
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  expect(errors.filter((e) => !/401/.test(e))).toEqual([]);
});

test("escritório de demonstração: telas, alertas de validade e plano", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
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
  await page.getByRole("button", { name: "Ver validades" }).click();
  await expect(page.getByRole("heading", { name: "Certidões" })).toBeVisible();
  await expect(page.getByText("CND-FEDERAL-1").first()).toBeVisible();
  await nav(page, "Calendário");
  await expect(page.locator(".day").first()).toBeVisible();
  await nav(page, "Documentos");
  await expect(
    page.getByText("notas-de-saida-exemplo.pdf").first(),
  ).toBeVisible();
  // plano sai da navegação e vive no menu da conta (teclado, Escape e clique fora)
  await expect(
    page.locator(".side .item", { hasText: /Conta|Plano/ }),
  ).toHaveCount(0);
  const account = page.locator(".side .firm");
  const planItem = page.getByRole("menuitem", { name: "Plano e cobrança" });
  await account.press("Enter");
  await expect(planItem).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(planItem).toHaveCount(0);
  await expect(account).toBeFocused();
  await account.click();
  await page.locator(".main").click({ position: { x: 5, y: 5 } });
  await expect(planItem).toHaveCount(0);
  await account.click();
  await planItem.click();
  await page.getByRole("button", { name: /^Rede/ }).click();
  await expect(page.getByRole("button", { name: /^Rede/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Gerar cobrança" }).click();
  await expect(page.getByText(/não configurado/).first()).toBeVisible();
});
