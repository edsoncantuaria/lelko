import { expect, test, type Page } from "@playwright/test";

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
const nav = (page: Page, name: string) =>
  page.locator(".side .item", { hasText: new RegExp(`^\\s*${name}`) }).click();

const nestedVertical = (page: Page, selector: string) =>
  page.evaluate((sel) => {
    const root = document.querySelector(sel);
    if (!root) return -1;
    return [...root.querySelectorAll("*")].filter((el) => {
      const style = getComputedStyle(el);
      return (
        ["auto", "scroll"].includes(style.overflowY) &&
        el.scrollHeight > el.clientHeight + 1
      );
    }).length;
  }, selector);

test("scroll único por área no desktop, fundo travado com modal e gaveta", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await loginDemo(page);
  const shell = await page.evaluate(() => {
    const side = document.querySelector(".side")!;
    const main = document.querySelector("#main")!;
    const wrap = document.querySelector(".shell")!;
    return {
      side: getComputedStyle(side).overflowY,
      main: getComputedStyle(main).overflowY,
      shell: getComputedStyle(wrap).overflowY,
      bodyScroll:
        document.scrollingElement!.scrollHeight > window.innerHeight + 1,
      sideInMain: main.contains(side),
      sideNested: [...side.querySelectorAll("*")].filter((el) => {
        const style = getComputedStyle(el);
        return (
          ["auto", "scroll"].includes(style.overflowY) &&
          el.scrollHeight > el.clientHeight + 1
        );
      }).length,
    };
  });
  expect(shell.side).toBe("auto");
  expect(shell.main).toBe("auto");
  expect(shell.shell).toBe("hidden");
  expect(shell.bodyScroll).toBe(false);
  expect(shell.sideInMain).toBe(false);
  expect(shell.sideNested).toBe(0);
  expect(await nestedVertical(page, "#main")).toBe(0);

  // modal com campos recolhidos abertos: rola só dentro do diálogo
  await page.setViewportSize({ width: 1440, height: 700 });
  await nav(page, "Clientes");
  await page
    .getByRole("button", { name: "Padaria Trigo Exemplo LTDA" })
    .first()
    .click();
  const drawer = page.locator(".drawer");
  await expect(drawer).toBeVisible();
  expect(
    await page.evaluate(() =>
      document.body.classList.contains("scroll-locked"),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => getComputedStyle(document.querySelector(".drawer")!).overflowY,
    ),
  ).toBe("auto");
  expect(await nestedVertical(page, ".drawer")).toBe(0);
  const drawerScrollable = await page.evaluate(() => {
    const d = document.querySelector(".drawer") as HTMLElement;
    const can = d.scrollHeight > d.clientHeight + 1;
    if (can) d.scrollTop = 40;
    return can ? d.scrollTop > 0 : true;
  });
  expect(drawerScrollable).toBe(true);

  await drawer.getByRole("button", { name: "Editar" }).click();
  const modal = page.locator(".dialog").last();
  await modal.getByRole("button", { name: "Mais detalhes" }).click();
  await expect(modal.locator(".more-grid")).toBeVisible();
  expect(
    await page.evaluate(() =>
      document.body.classList.contains("scroll-locked"),
    ),
  ).toBe(true);
  const modalInfo = await page.evaluate(() => {
    const d = document.querySelector(".dialog") as HTMLElement;
    const back = document.querySelector(".backdrop") as HTMLElement;
    const style = getComputedStyle(d);
    const can = d.scrollHeight > d.clientHeight + 1;
    if (can) d.scrollTop = 60;
    return {
      overflow: style.overflowY,
      maxHeight: d.getBoundingClientRect().height,
      can,
      scrolled: can ? d.scrollTop > 0 : true,
      backdropOverflow: getComputedStyle(back).overflowY,
      bodyOverflow: getComputedStyle(document.body).overflowY,
      nested: [...d.querySelectorAll("*")].filter((el) => {
        const st = getComputedStyle(el);
        return (
          ["auto", "scroll"].includes(st.overflowY) &&
          el.scrollHeight > el.clientHeight + 1
        );
      }).length,
    };
  });
  expect(modalInfo.overflow).toBe("auto");
  expect(modalInfo.can || modalInfo.maxHeight <= 700).toBe(true);
  expect(modalInfo.scrolled).toBe(true);
  expect(modalInfo.backdropOverflow).toBe("visible");
  expect(modalInfo.bodyOverflow).toBe("hidden");
  expect(modalInfo.nested).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".dialog")).toHaveCount(0);
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      document.body.classList.contains("scroll-locked"),
    ),
  ).toBe(false);
});

test("scroll único no celular 390, modal longo e folha Mais", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await loginDemo(page);
  const base = await page.evaluate(() => {
    const main = document.querySelector("#main")!;
    const side = document.querySelector(".side")!;
    const shell = document.querySelector(".shell")!;
    return {
      main: getComputedStyle(main).overflowY,
      sideDisplay: getComputedStyle(side).display,
      shell: getComputedStyle(shell).overflowY,
    };
  });
  expect(base.main).toBe("visible");
  expect(base.sideDisplay).toBe("none");
  expect(base.shell).toBe("visible");
  expect(await nestedVertical(page, "#main")).toBe(0);

  await page
    .locator(".bottom")
    .getByRole("button", { name: "Clientes" })
    .click();
  await page
    .getByRole("button", { name: "Padaria Trigo Exemplo LTDA" })
    .first()
    .click();
  const drawer = page.locator(".drawer");
  await expect(drawer).toBeVisible();
  expect(
    await page.evaluate(() =>
      document.body.classList.contains("scroll-locked"),
    ),
  ).toBe(true);
  expect(await nestedVertical(page, ".drawer")).toBe(0);
  await drawer.getByRole("button", { name: "Editar" }).click();
  const modal = page.locator(".dialog").last();
  await modal.getByRole("button", { name: "Mais detalhes" }).click();
  await expect(modal.locator(".more-grid")).toBeVisible();
  const mobileModal = await page.evaluate(() => {
    const d = document.querySelector(".dialog") as HTMLElement;
    const style = getComputedStyle(d);
    const can = d.scrollHeight > d.clientHeight + 1;
    const before = window.scrollY;
    d.scrollTop = 80;
    return {
      overflow: style.overflowY,
      can,
      scrolled: can ? d.scrollTop > 0 : true,
      bodyStill: window.scrollY === before,
      box: d.getBoundingClientRect().toJSON(),
      nested: [...d.querySelectorAll("*")].filter((el) => {
        const st = getComputedStyle(el);
        return (
          ["auto", "scroll"].includes(st.overflowY) &&
          el.scrollHeight > el.clientHeight + 1
        );
      }).length,
    };
  });
  expect(mobileModal.overflow).toBe("auto");
  expect(mobileModal.can).toBe(true);
  expect(mobileModal.scrolled).toBe(true);
  expect(mobileModal.bodyStill).toBe(true);
  expect(mobileModal.box.bottom).toBeLessThanOrEqual(844.5);
  expect(mobileModal.nested).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page.locator(".dialog")).toHaveCount(0);
  await expect(drawer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      document.body.classList.contains("scroll-locked"),
    ),
  ).toBe(false);

  await page.locator(".bottom").getByRole("button", { name: "Mais" }).click();
  const sheet = page.locator(".sheet");
  await expect(sheet).toBeVisible();
  expect(
    await page.evaluate(() =>
      document.body.classList.contains("scroll-locked"),
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => getComputedStyle(document.querySelector(".sheet")!).overflowY,
    ),
  ).toBe("auto");
  expect(await nestedVertical(page, ".sheet")).toBe(0);
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      document.body.classList.contains("scroll-locked"),
    ),
  ).toBe(false);
});
