import { expect, test, type Page } from "@playwright/test";

const LEARN = [
  ["Por onde começar", "/comecar"],
  ["Primeiros passos", "/primeiros-passos"],
  ["Conferir um investimento", "/conferir"],
  ["Comparar investimentos", "/comparar"],
  ["Contas da renda fixa", "/renda-fixa"],
  ["Glossário", "/glossario"],
];
const ALL = [["Minha carteira", "/carteira"], ["Carteira de exemplo", "/demo/ana"], ["Ativos", "/dados"], ...LEARN];

const nav = (page: Page) => page.getByRole("navigation", { name: "Principal" });

test("every tool is reachable from the menu", async ({ page }) => {
  for (const [label, url] of LEARN) {
    await page.goto("/");
    await nav(page).getByRole("button", { name: "Aprender" }).click();
    await nav(page).getByRole("link", { name: label, exact: true }).click();
    await page.waitForURL(`**${url}`);
    await expect(nav(page).getByRole("link", { name: label, exact: true })).not.toBeVisible();
  }
});

test("the phone menu fits one line and lists every screen", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/dados");
  await expect(nav(page).getByRole("link", { name: "Minha carteira" })).toBeVisible();
  expect((await page.locator("header").first().boundingBox())!.height).toBe(56);
  const widths = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  expect(widths[0]).toBeLessThanOrEqual(widths[1]);
  await nav(page).getByRole("button", { name: "Menu" }).click();
  const links = nav(page).locator("[popover]:popover-open a");
  expect(await links.evaluateAll((items) => items.map((item) => [item.textContent, item.getAttribute("href")]))).toEqual(ALL);
  await links.filter({ hasText: "Glossário" }).click();
  await page.waitForURL("**/glossario");
});

test("the bar fits narrow phones, with each button in one line and inside the margin", async ({ page }) => {
  for (const width of [375, 360, 320]) {
    await page.setViewportSize({ width, height: 700 });
    await page.goto("/glossario");
    const menu = (await nav(page).getByRole("button", { name: "Menu" }).boundingBox())!;
    const wallet = (await nav(page).getByRole("link", { name: "Minha carteira" }).boundingBox())!;
    expect(menu.height).toBeLessThan(40);
    expect(wallet.height).toBeLessThan(40);
    expect(wallet.x + wallet.width).toBeLessThanOrEqual(width - 15);
  }
});

test("the menu closes on Esc and on a click outside, and opens under the bar", async ({ page }) => {
  await page.goto("/glossario");
  const button = nav(page).getByRole("button", { name: "Aprender" });
  const panel = nav(page).locator("[popover]:popover-open");
  await button.click();
  await expect(panel).toBeVisible();
  const bar = (await page.locator("header").first().boundingBox())!;
  expect((await panel.boundingBox())!.y).toBeGreaterThanOrEqual(bar.y + bar.height - 1);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await button.click();
  await page.mouse.click(20, 500);
  await expect(panel).toHaveCount(0);
});

test("on a phone lying down the menu scrolls to its last link", async ({ page }) => {
  await page.setViewportSize({ width: 667, height: 375 });
  await page.goto("/glossario");
  await nav(page).getByRole("button", { name: "Menu" }).click();
  const panel = nav(page).locator("[popover]:popover-open");
  const box = (await panel.boundingBox())!;
  expect(box.y + box.height).toBeLessThanOrEqual(375);
  const last = panel.getByRole("link").last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toBeInViewport({ ratio: 1 });
});
