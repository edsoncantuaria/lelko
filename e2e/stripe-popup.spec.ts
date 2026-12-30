import { expect, test, type Page } from "@playwright/test";

const CHECKOUT = "https://checkout.stripe.test/sessao-ficticia";

/** Injeta cobranças pendentes e o modo da chave: a Stripe real nunca é chamada. */
async function openPlan(page: Page, stripeModoTeste: boolean) {
  await page
    .context()
    .route("https://checkout.stripe.test/**", (route) =>
      route.fulfill({ contentType: "text/html", body: "checkout ficticio" }),
    );
  await page.route("**/api/billing", async (route) => {
    const response = await route.fetch();
    if (!response.ok()) return route.fulfill({ response });
    const charge = (id: string, provider: string) => ({
      id,
      provider,
      status: "pending",
      amountCents: 14900,
      installments: 1,
      checkoutUrl: CHECKOUT,
      pixCode: "",
    });
    await route.fulfill({
      response,
      json: {
        ...(await response.json()),
        stripeModoTeste,
        charges: [charge("a", "stripe"), charge("b", "mercadopago")],
      },
    });
  });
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
  await page.locator(".side .firm").click();
  await page.getByRole("menuitem", { name: "Plano e cobrança" }).click();
}
const row = (page: Page, provider: string) =>
  page.getByRole("row", { name: new RegExp(`^${provider}`) });

test("chave de teste: pop-up antes do checkout", async ({ page }) => {
  await openPlan(page, true);
  const trigger = row(page, "stripe").getByRole("button", {
    name: "Abrir pagamento",
  });
  const dialog = page.getByRole("alertdialog", { name: "Simular o pagamento" });
  const cancel = dialog.getByRole("button", { name: "Cancelar" });
  const proceed = dialog.getByRole("button", {
    name: "Continuar para o checkout",
  });
  const url = page.url();

  await trigger.click();
  await expect(dialog).toContainText("4242 4242 4242 4242");
  await expect(dialog).toContainText("4000 0000 0000 0002");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(proceed).toBeFocused();
  await cancel.click();
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(5, 5);
  await expect(dialog).toHaveCount(0);
  expect(page.context().pages()).toHaveLength(1);
  expect(page.url()).toBe(url);

  await trigger.click();
  const [checkout] = await Promise.all([
    page.context().waitForEvent("page"),
    proceed.click(),
  ]);
  await expect(checkout).toHaveURL(CHECKOUT);
  await expect(dialog).toHaveCount(0);

  // Mercado Pago segue direto, sem pop-up
  await expect(row(page, "mercadopago").getByRole("link")).toHaveAttribute(
    "href",
    CHECKOUT,
  );
});

test("chave live ou ausente: link direto, sem pop-up", async ({ page }) => {
  await openPlan(page, false);
  const link = row(page, "stripe").getByRole("link", {
    name: "Abrir pagamento",
  });
  const [checkout] = await Promise.all([
    page.context().waitForEvent("page"),
    link.click(),
  ]);
  await expect(checkout).toHaveURL(CHECKOUT);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});
