import path from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { deleteEverything, launch, signIn, skipWithoutUsers } from "./session";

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

test("a session that cannot be renewed goes to the login page, not to the guest wallet", async ({ page, context, baseURL }) => {
  test.skip(!process.env.SUPABASE_URL, "needs the project address");
  const project = new URL(process.env.SUPABASE_URL!).hostname.split(".")[0];
  const session = {
    access_token: "a.b.c",
    refresh_token: "invalido",
    token_type: "bearer",
    expires_in: 3600,
    expires_at: 1700000000,
    user: { id: "00000000-0000-4000-8000-000000000000" },
  };
  const value = `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`;
  await context.addCookies([{ name: `sb-${project}-auth-token`, value, url: baseURL! }]);
  await page.goto("/carteira");
  await expect(page).toHaveURL(/\/entrar/);
  await main(page).getByRole("link", { name: "Continuar sem conta" }).click();
  await expect(main(page).getByText("Sua carteira está vazia.")).toBeVisible();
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

test("the visitor's launches are saved only after the click", async ({ page }) => {
  skipWithoutUsers();
  await signIn(page, "A");
  await deleteEverything(page);
  await page.context().clearCookies();
  await launchAsVisitor(page, PETR4);
  await launch(page, { ...PETR4, asset: "TD-SELIC-20290301", quantity: "0.5", price: "14000", date: "2024-05-02" });
  try {
    await signIn(page, "A");
    await page.goto("/carteira");
    await expect(main(page).getByText("Você tem 2 lançamentos neste navegador")).toBeVisible();
    await expect(asset(page, /Petrobras/)).toHaveCount(0);
    await main(page).getByRole("button", { name: "Salvar na minha conta" }).click();
    await expect(main(page).getByText("2 salvos na conta.")).toBeVisible();
    await expect(asset(page, /Petrobras/)).toBeVisible();
    await expect(asset(page, /Tesouro Selic/)).toBeVisible();
    await page.reload();
    await expect(asset(page, /Petrobras/)).toBeVisible();
    await expect(main(page).getByText("neste navegador")).toHaveCount(0);
  } finally {
    await deleteEverything(page);
  }
});

test("a launch that is already in the account is not saved twice", async ({ page }) => {
  skipWithoutUsers();
  await signIn(page, "A");
  await deleteEverything(page);
  try {
    await launch(page, PETR4);
    await page.context().clearCookies();
    await launchAsVisitor(page, PETR4);
    await signIn(page, "A");
    await page.goto("/carteira");
    await main(page).getByRole("button", { name: "Salvar na minha conta" }).click();
    await expect(main(page).getByText("1 já estava na conta e não entrou de novo.")).toBeVisible();
    await page.goto("/carteira/lancar");
    await expect(main(page).getByRole("button", { name: /Apagar compra de/ })).toHaveCount(1);
  } finally {
    await deleteEverything(page);
  }
});

test("discarding leaves the account as it was", async ({ page }) => {
  skipWithoutUsers();
  await signIn(page, "A");
  await deleteEverything(page);
  await page.context().clearCookies();
  await launchAsVisitor(page, PETR4);
  await signIn(page, "A");
  await page.goto("/carteira");
  page.once("dialog", (dialog) => dialog.accept());
  await main(page).getByRole("button", { name: "Descartar" }).click();
  await expect(main(page).getByText("neste navegador")).toHaveCount(0);
  await expect(main(page).getByText("Sua carteira está vazia.")).toBeVisible();
});

test("sign-in and sign-up are both visible", async ({ page }) => {
  await page.goto("/entrar");
  const signInForm = page.getByRole("form", { name: "Entrar", exact: true });
  const signUpForm = page.getByRole("form", { name: "Criar conta", exact: true });
  await expect(signInForm).toBeVisible();
  await expect(signUpForm).toBeVisible();
  await page.setViewportSize({ width: 375, height: 812 });
  const top = async (form: typeof signInForm) => (await form.boundingBox())!.y;
  expect(await top(signInForm)).toBeLessThan(await top(signUpForm));
  await page.goto("/entrar?criar=1");
  expect(await top(signUpForm)).toBeLessThan(await top(signInForm));
  await main(page).getByRole("link", { name: "Continuar sem conta" }).click();
  await expect(page).toHaveURL(/\/carteira$/);
});

test("the first screen leads to the wallet, without covering the stage buttons on a phone", async ({ page }) => {
  for (const viewport of [{ width: 375, height: 667 }, { width: 360, height: 740 }, { width: 360, height: 640 }]) {
    await page.setViewportSize(viewport);
    await page.goto("/");
    const link = page.getByRole("link", { name: "Montar minha carteira, sem criar conta" });
    await expect(link).toBeInViewport();
    expect((await link.boundingBox())!.height, JSON.stringify(viewport)).toBeLessThan(48);
    const text = page.getByRole("heading", { level: 1 }).locator("xpath=..");
    const textBottom = await text.evaluate((element) => element.getBoundingClientRect().bottom);
    const buttonsTop = await page
      .getByRole("navigation", { name: "Etapas do crescimento" })
      .evaluate((element) => element.getBoundingClientRect().top);
    expect(textBottom, JSON.stringify(viewport)).toBeLessThanOrEqual(buttonsTop);
  }
  await expect(page.locator('main a[href^="/entrar"]')).toHaveCount(0);
  await page.getByRole("link", { name: "Montar minha carteira, sem criar conta" }).click();
  await expect(page).toHaveURL(/\/carteira$/);
});

test("an import that does not fit says so and keeps the rows to launch", async ({ page }) => {
  await page.addInitScript(() => {
    const row = { ticker: "PETR4", type: "buy", quantity: 1, price: 1, date: "2024-01-02" };
    const transactions = Array.from({ length: 1999 }, (_, index) => ({ ...row, id: index + 1 }));
    localStorage.setItem("carteira-visitante", JSON.stringify({ version: 1, transactions, fixedIncome: [] }));
  });
  await page.goto("/carteira/importar");
  const form = page.getByRole("region", { name: "Importar extrato" });
  await form
    .getByLabel("Extrato de negociação (.xlsx)")
    .setInputFiles(path.join(__dirname, "fixtures", "negociacao.xlsx"));
  await form.getByRole("button", { name: "Lançar 3 operações" }).click();
  await expect(form.getByText("Este navegador guarda até 2000 lançamentos.").filter({ visible: true }).first()).toBeVisible();
  await expect(form.getByText("Já está na carteira")).toHaveCount(0);
  await expect(form.getByRole("button", { name: "Lançar 3 operações" })).toBeEnabled();
});

test("the home page does not promise privacy that the browser wallet does not have", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByText("sem criar conta. Só você vê")).toHaveCount(0);
});
