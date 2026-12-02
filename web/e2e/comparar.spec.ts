import { expect, test, type Page } from "@playwright/test";

const ALWAYS = "O site mostra fatos passados e não diz qual é melhor.";
const main = (page: Page) => page.getByRole("main").filter({ visible: true });

async function fits(page: Page): Promise<void> {
  const widths = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(widths[0]).toBeLessThanOrEqual(widths[1]);
}

test("two assets chosen in the form appear side by side, with no winner", async ({ page }) => {
  await page.goto("/comparar");
  await main(page).getByLabel("Primeiro", { exact: true }).fill("petr4");
  await main(page).getByLabel("Segundo", { exact: true }).fill("HGLG11");
  await main(page).getByRole("button", { name: "Comparar" }).click();
  await expect(page).toHaveURL(/\/comparar\?a=petr4&b=HGLG11/);
  const columns = main(page).getByRole("article");
  await expect(columns).toHaveCount(2);
  await expect(columns.nth(0).getByRole("heading", { name: "Petrobras PN" })).toBeVisible();
  await expect(columns.nth(0).getByText("Uma parte da empresa")).toBeVisible();
  await expect(columns.nth(1).getByText("Fundo imobiliário.")).toBeVisible();
  for (const label of ["Maior queda no período", "Oscilação", "Retorno ao ano"]) {
    await expect(main(page).getByText(label, { exact: true }).filter({ visible: true })).toHaveCount(2);
  }
  await expect(main(page).getByText(ALWAYS)).toBeVisible();
  await expect(main(page).getByText("São tipos diferentes de investimento, com riscos diferentes.")).toBeVisible();
  await expect(main(page).getByText(/Histórico desde [a-z]{3}\/\d{4}/)).toHaveCount(2);
  await expect(main(page).getByRole("heading", { name: "R$ 1.000 no mesmo período" })).toBeVisible();
  await expect(main(page).getByText("Não indica o que vai acontecer daqui para frente.")).toBeVisible();
  const text = (await main(page).innerText()).toLowerCase();
  for (const word of ["melhor opção", "vencedor", "ranking"]) expect(text).not.toContain(word);
});

test("the order is the one the person chose", async ({ page }) => {
  await page.goto("/comparar?a=HGLG11&b=PETR4");
  await expect(main(page).getByRole("article").nth(0).getByRole("heading", { level: 2 })).toContainText(/HGLG|Pátria|Log/i);
  await expect(main(page).getByRole("article").nth(1).getByRole("heading", { name: "Petrobras PN" })).toBeVisible();
});

test("a brick fund and a paper fund get their warning", async ({ page }) => {
  await page.goto("/comparar?a=HGLG11&b=KNCR11");
  await expect(main(page).getByText("Fundos de tijolo e de papel não se comparam pelos mesmos indicadores.")).toBeVisible();
  await expect(main(page).getByText("São tipos diferentes de investimento")).toHaveCount(0);
});

test("a title with coupons shows a dash and stays out of the R$ 1.000", async ({ page }) => {
  await page.goto("/comparar?a=PETR4&b=TD-IPCAJ-20350515");
  const bond = main(page).getByRole("article").nth(1);
  await expect(bond.getByText("—", { exact: true })).toBeVisible();
  await expect(main(page).getByText("paga juros no caminho e fica fora desta conta")).toBeVisible();
});

test("the same asset twice, an unknown one and an incomplete choice explain themselves", async ({ page }) => {
  await page.goto("/comparar?a=PETR4&b=petr4");
  await expect(main(page).getByText("Escolha ativos diferentes.")).toBeVisible();
  await page.goto("/comparar?a=PETR4&b=zzzz");
  await expect(main(page).getByText("Não encontramos “zzzz” entre os ativos acompanhados pelo site.")).toBeVisible();
  await page.goto("/comparar?a=PETR4&b=%25");
  await expect(main(page).getByText("Não encontramos “%” entre os ativos acompanhados pelo site.")).toBeVisible();
  await page.goto("/comparar?a=PETR4&a=VALE3&b=");
  await expect(main(page).getByText("Escolha o segundo ativo para comparar.")).toBeVisible();
  await page.goto("/comparar");
  await expect(main(page).getByRole("article")).toHaveCount(0);
});

test("a name shared by several assets asks which one, keeping the other choice", async ({ page }) => {
  await page.goto("/comparar?a=petrobras&b=VALE3");
  await expect(main(page).getByRole("heading", { name: "Qual destes?" })).toBeVisible();
  await main(page).getByRole("link", { name: /Petrobras PN/ }).click();
  await expect(page).toHaveURL(/a=PETR4/);
  await expect(page).toHaveURL(/b=VALE3/);
  await expect(main(page).getByRole("article")).toHaveCount(2);
});

test("three assets fit a phone", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/comparar?a=PETR4&b=HGLG11&c=TD-IPCA-20350515");
  await expect(main(page).getByRole("article")).toHaveCount(3);
  await fits(page);
});

test("the chart names every line, with a legend that does not depend on color", async ({ page }) => {
  await page.goto("/comparar?a=PETR4&b=HGLG11");
  const chart = main(page).getByRole("img", { name: /R\$ 1\.000 em Petrobras PN, Pátria Log e CDI/ });
  await expect(chart).toBeVisible();
  const legend = main(page).getByRole("list", { name: "Legenda do gráfico e valor final" });
  for (const name of ["Petrobras PN", "Pátria Log", "CDI"]) await expect(legend.getByText(name).filter({ visible: true }).first()).toBeVisible();
  const lines = chart.locator("path.recharts-line-curve");
  await expect(lines).toHaveCount(3); // drawn only after the page is interactive
  const strokes = await lines.evaluateAll((paths) =>
    paths.map((path) => `${path.getAttribute("stroke")} ${path.getAttribute("stroke-dasharray")}`),
  );
  expect(new Set(strokes).size).toBe(3);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.reload();
  await expect(chart).toBeVisible();
  await fits(page);
});

test("the check screen and the asset page lead to the comparison, already started", async ({ page }) => {
  for (const url of ["/conferir?ativo=PETR4", "/dados/PETR4"]) {
    await page.goto(url);
    await main(page).getByRole("link", { name: "Comparar com outro" }).click();
    await expect(page).toHaveURL(/\/comparar\?a=PETR4$/);
    await expect(main(page).getByLabel("Primeiro", { exact: true })).toHaveValue("PETR4");
    await expect(main(page).getByText("Escolha o segundo ativo para comparar.")).toBeVisible();
  }
});

test("an inactive asset has no way into a comparison that does not know it", async ({ page }) => {
  await page.goto("/dados/NATU3");
  await expect(main(page).getByRole("heading", { level: 1 })).toBeVisible();
  await expect(main(page).getByRole("link", { name: "Comparar com outro" })).toHaveCount(0);
});

test("an index is described as an index", async ({ page }) => {
  await page.goto("/comparar?a=%5EBVSP&b=PETR4");
  const index = main(page).getByRole("article").nth(0);
  await expect(index.getByText("É uma média de muitas ações")).toBeVisible();
  await expect(index.getByText("O preço depende do resultado da empresa")).toHaveCount(0);
  await expect(main(page).getByText("O índice serve de comparação: não pode ser comprado diretamente.")).toBeVisible();
});

test("a long text without spaces does not scroll a phone sideways", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto(`/comparar?a=PETR4&b=${"x".repeat(120)}`);
  await expect(main(page).getByText("Não encontramos")).toBeVisible();
  await fits(page);
});

test("the sentences of the R$ 1.000 match what was calculated", async ({ page }) => {
  const section = main(page).getByRole("region", { name: "R$ 1.000 no mesmo período" });
  const past = "Conta feita com os preços do passado";
  const pointer = "Para o mesmo período, veja";

  await page.goto("/comparar?a=TD-SELIC-20310301&b=TD-IPCA-20350515");
  await expect(section.getByText(/^De \d\d\/\d\d\/\d{4} a \d\d\/\d\d\/\d{4}\.$/)).toBeVisible();
  await expect(section.getByText("contando proventos")).toHaveCount(0);

  await page.goto("/comparar?a=TD-IPCAJ-20350515&b=TD-PREJ-20350101");
  await expect(section.getByText("fica fora desta conta")).toHaveCount(2);
  await expect(section.getByText(past)).toHaveCount(0);
  await expect(main(page).getByText(pointer)).toHaveCount(0);

  await page.goto("/comparar?a=TD-IPCA-20320815&b=PETR4");
  await expect(section.getByText("Estes ativos têm menos de um ano de histórico em comum")).toBeVisible();
  await expect(section.getByText(past)).toHaveCount(0);
  await expect(main(page).getByText(pointer)).toHaveCount(0);

  await page.goto("/comparar?a=TD-IPCA-20320815&b=TD-IPCAJ-20350515");
  await expect(section.getByText("Este ativo tem menos de um ano de histórico, então a conta não é feita.")).toBeVisible();
  await expect(section.getByText("Estes ativos têm")).toHaveCount(0);
});
