import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { launch } from "./session";

const NOTICE =
  "Esta carteira fica só neste navegador. Ela some se você limpar os dados e não aparece em outro aparelho. Para calcular, o site recebe seus lançamentos, mas não os grava no banco.";
const PETR4 = { asset: "PETR4", operation: "Compra", quantity: "10", price: "30", date: "2024-03-15" } as const;
const ITUB4 = { ...PETR4, asset: "ITUB4" } as const;

const main = (page: Page) => page.getByRole("main").filter({ visible: true });
const asset = (page: Page, name: RegExp) => main(page).getByRole("link", { name });

async function launchAsVisitor(page: Page, input: typeof PETR4 | typeof ITUB4): Promise<void> {
  await page.goto("/carteira/lancar");
  await launch(page, input);
}

test("a visitor launches a purchase and sees the wallet without an account", async ({ page }) => {
  await launchAsVisitor(page, PETR4);
  await page.goto("/carteira");
  await expect(page).toHaveURL(/\/carteira$/);
  await expect(asset(page, /Petrobras/)).toBeVisible();
  await expect(main(page).getByText(NOTICE)).toBeVisible();
  await page.reload();
  await expect(asset(page, /Petrobras/)).toBeVisible();
});

test("an impossible sale shows the rule", async ({ page }) => {
  await launchAsVisitor(page, PETR4);
  await launch(page, { ...PETR4, operation: "Venda", quantity: "11" });
  await expect(main(page).getByText("Esta operação deixaria a posição negativa em 15/03/2024.")).toBeVisible();
});

test("fixed income works without an account", async ({ page }) => {
  await page.goto("/carteira/lancar");
  const form = page.getByRole("form", { name: "Renda fixa" });
  await form.getByLabel("Nome").fill("CDB de teste");
  await form.getByLabel("Valor aplicado").fill("1000");
  await form.getByLabel("Percentual do CDI").fill("100");
  await form.getByLabel("Data de início").fill("2024-01-02");
  await form.getByRole("button", { name: "Salvar renda fixa" }).click();
  await expect(main(page).getByRole("button", { name: /Apagar renda fixa CDB de teste/ })).toBeVisible();
  await page.goto("/carteira");
  await expect(main(page).getByText("CDB de teste").first()).toBeVisible();
});

test("two tabs do not erase each other", async ({ context }) => {
  const first = await context.newPage();
  const second = await context.newPage();
  await first.goto("/carteira/lancar");
  await second.goto("/carteira/lancar");
  await launch(first, PETR4);
  await launch(second, ITUB4);
  await first.goto("/carteira");
  await expect(asset(first, /Petrobras/)).toBeVisible();
  await expect(asset(first, /Itaú/)).toBeVisible();
});

test("a split after the purchase is explained in the list", async ({ page }) => {
  await page.goto("/carteira/lancar");
  await launch(page, { ...PETR4, asset: "MGLU3", date: "2020-03-16" });
  await expect(main(page).getByText("Depois houve")).toBeVisible();
});

test("deleting and clearing empty the wallet", async ({ page }) => {
  await launchAsVisitor(page, PETR4);
  await launch(page, ITUB4);
  await main(page).getByRole("button", { name: /Apagar compra de Petrobras/ }).click();
  await expect(main(page).getByRole("button", { name: /Apagar compra de/ })).toHaveCount(1);
  await page.goto("/carteira");
  await expect(asset(page, /Itaú/)).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await main(page).getByRole("button", { name: "Apagar tudo" }).click();
  await expect(asset(page, /Itaú/)).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await main(page).getByRole("button", { name: "Apagar tudo" }).click();
  await expect(main(page).getByText("Sua carteira está vazia.")).toBeVisible();
});

test("a browser that refuses storage shows the notice", async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw new Error("blocked");
    };
  });
  await launchAsVisitor(page, PETR4);
  await expect(main(page).getByText("Este navegador não deixou guardar a carteira.")).toBeVisible();
});

test("a broken session goes to the login page", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "sb-teste-auth-token", value: "invalido", url: baseURL! }]);
  await page.goto("/carteira");
  await expect(page).toHaveURL(/\/entrar/);
});

test("a sign-up that was not confirmed yet keeps the guest wallet", async ({ page, context, baseURL }) => {
  await context.addCookies([{ name: "sb-teste-auth-token-code-verifier", value: "x", url: baseURL! }]);
  await page.goto("/carteira");
  await expect(main(page).getByText("Sua carteira está vazia.")).toBeVisible();
});

test("the guest screens fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await launchAsVisitor(page, PETR4);
  for (const url of ["/carteira/lancar", "/carteira"]) {
    await page.goto(url);
    await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
    if (url === "/carteira") await expect(asset(page, /Petrobras/)).toBeVisible();
    const widths = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(widths[0]).toBeLessThanOrEqual(widths[1]);
  }
});

test("a visitor imports the B3 statement once and not twice", async ({ page }) => {
  const file = path.join(__dirname, "fixtures", "negociacao.xlsx");
  await page.goto("/carteira");
  await main(page).getByRole("link", { name: "Importar da B3" }).click();
  const form = page.getByRole("region", { name: "Importar extrato" });
  await form.getByLabel("Extrato de negociação (.xlsx)").setInputFiles(file);
  await expect(form.getByText("4 operações lidas, 3 para lançar.")).toBeVisible();
  await expect(form.getByRole("row").filter({ hasText: "ZZZZ3" })).toContainText("Fora da lista do site");
  await form.getByRole("button", { name: "Lançar 3 operações" }).click();
  await expect(form.getByRole("status")).toContainText("3 operações salvas.");

  await page.reload();
  await form.getByLabel("Extrato de negociação (.xlsx)").setInputFiles(file);
  await expect(form.getByText("4 operações lidas, 0 para lançar.")).toBeVisible();
  await expect(form.getByRole("button", { name: "Lançar 0 operações" })).toBeDisabled();

  await page.goto("/carteira");
  await expect(main(page).getByRole("row").filter({ hasText: "ITUB4" })).toBeVisible();
});
