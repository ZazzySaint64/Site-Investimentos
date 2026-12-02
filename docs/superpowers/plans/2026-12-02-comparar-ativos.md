# Comparar ativos: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A pessoa compara 2 ou 3 ativos lado a lado, com fatos passados, sem vencedor.

**Architecture:** `/comparar` é uma página de servidor que lê a escolha da URL. As descrições de Conferir viram módulos partilhados. Uma função pura calcula R$ 1.000 no período comum, e um componente de cliente desenha as linhas com Recharts.

**Tech Stack:** Next.js 16.4.5, React 19.3, TypeScript, Tailwind 4, Recharts, `node --test`, Playwright. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-02-comparar-ativos-design.md`

## Global Constraints

- Custo zero. Nenhuma variável nova. Nenhuma mudança no banco.
- Nada ordena, destaca, pontua ou indica um vencedor. Ordem da escolha.
- Textos fixos exatamente como na seção 3 da spec.
- Título com cupom (`paysCoupons`) mostra "—" e fica fora de R$ 1.000.
- Cada número tem frase simples; alta e queda usam `+` ou `−`; a tela mostra a data dos dados; tudo funciona em 375 px sem rolagem horizontal.
- O site lê só do banco. Antes de mexer em API do Next, ler `web/node_modules/next/dist/docs/`.
- Verificações param na primeira falha, sem `| tail` que esconda o código de saída.
- Cada tarefa com tela termina com teste pela interface, pelo `abrir-site.bat` da worktree.
- Commits e push só em `comparar-fgc`. Merge em `main` só com aprovação do autor.

## Review Focus

- Ativo sem preço, ou com menos de um ano: a tela explica e não quebra (Tarefa 1 e 3).
- Feriados diferentes (Tesouro e bolsa): o dia sem preço usa o último anterior, e nenhuma linha some (Tarefa 1).
- Mesmo ativo duas vezes, campo vazio, texto com `%` ou acento: mensagem, não erro 500 (Tarefa 3).
- Banco fora: tela de erro de sempre, com "Tentar de novo" (Tarefa 3).
- Três nomes longos em 375 px, e gráfico legível sem cor (Tarefa 4).

---

### Task 1: R$ 1.000 no período comum

**Files:** Create `web/lib/compare.ts`, `web/lib/compare.test.ts`

**Interfaces:**
- Consumes: `PricePoint`, `MacroPoint`; `yearsBefore` sai de `phrases.ts` como export.
- Produces:
  - `type CommonGrowth = { since: string; until: string; points: { date: string; values: number[]; cdi: number | null }[]; final: number[]; finalCdi: number | null }`
  - `commonGrowth(series: PricePoint[][], cdi: { date: string; value: number }[]): CommonGrowth | null`
  - `historySince(prices: PricePoint[]): string | null`
  - `historiesDiffer(since: (string | null)[]): boolean` (mais de 31 dias)

- [ ] **Step 1: Teste que falha.** Casos: dois ativos com inícios diferentes começam no mais tardio; fim no menor último dia; no máximo 5 anos; `null` com menos de um ano em comum ou lista vazia; feriado usa o último preço anterior; CDI composto só com dias depois do início; `final` bate com o último ponto; `historiesDiffer(["2021-11-03","2021-11-20"])` é `false` e com `"2023-01-02"` é `true`.

```ts
const days = (from: string, prices: number[]) =>
  prices.map((adj_close, index) => {
    const date = new Date(Date.parse(`${from}T00:00:00Z`) + index * 86400000).toISOString().slice(0, 10);
    return { date, close: adj_close, adj_close };
  });

test("both start at the later first day, and a missing day uses the last price before it", () => {
  const long = days("2024-01-01", Array.from({ length: 500 }, () => 10));
  const late = days("2024-01-11", Array.from({ length: 480 }, (_, i) => (i === 479 ? 20 : 10)));
  late.splice(100, 1);
  const growth = commonGrowth([long, late], [])!;
  assert.equal(growth.since, "2024-01-11");
  assert.equal(growth.until, late.at(-1)!.date);
  assert.deepEqual(growth.final, [1000, 2000]);
  assert.ok(growth.points.every((point) => point.values.every(Number.isFinite)));
});
```

- [ ] **Step 2:** `npm test`. Esperado: FAIL, módulo não existe.
- [ ] **Step 3: Implementar.** Datas: união ordenada entre `since` e `until`, com preço carregado do último dia anterior. Pontos: um a cada 5 datas, mais o último.
- [ ] **Step 4:** `npm test && npm run lint`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: R$ 1.000 no período comum`.

### Task 2: Partilhar as descrições de Conferir

**Files:** Create `web/lib/describe.ts`, `web/components/Fact.tsx`; Modify `web/app/conferir/page.tsx`

**Interfaces:**
- Produces: `whatItIs(asset, fii)`, `whatCanGoWrong(asset)` com as assinaturas atuais; `Fact` com as props atuais.

- [ ] **Step 1:** Mover sem mudar texto. É refatoração: os testes de `conferir.spec.ts` e `fundos.spec.ts` são a rede.
- [ ] **Step 2:** `npm test && npm run lint && npx tsc --noEmit && npx playwright test conferir.spec fundos.spec`. Esperado: PASS antes e depois.
- [ ] **Step 3: Commit** `refactor: descrições de Conferir viram módulos`.

### Task 3: Tela `/comparar`

**Files:** Create `web/app/comparar/page.tsx`, `web/app/comparar/error.tsx`, `web/e2e/comparar.spec.ts`

**Interfaces:**
- Consumes: Tasks 1 e 2; `findAssets`, `getAssets`, `getPrices`, `getCdiHistory`, `getDividends`, `getFiiReports`, `fundKind`.
- Produces: rota `/comparar?a&b&c`, `export const instant = false`.

- [ ] **Step 1: e2e que falha:** escolher `PETR4` e `HGLG11` pelo formulário mostra as duas descrições, "O site mostra fatos passados e não diz qual é melhor." e "São tipos diferentes de investimento, com riscos diferentes."; tijolo com papel (`HGLG11`, `KNCR11`) mostra o aviso; `TD-IPCAJ-20350515` mostra "—" e a explicação; mesmo ativo duas vezes; campo com `%` e com "zzzz"; só um ativo; nome ambíguo (`petrobras`) abre "Qual destes?"; três ativos em 375 px sem rolagem; a página não contém "melhor opção", "vencedor" nem "ranking".
- [ ] **Step 2:** `npx playwright test comparar.spec`. Esperado: FAIL, 404.
- [ ] **Step 3: Implementar** sem o gráfico. Valores finais em texto.
- [ ] **Step 4:** `npm test && npm run lint && npx tsc --noEmit && npm run build && npx playwright test comparar.spec conferir.spec`. Esperado: PASS.
- [ ] **Step 5: Testar pela interface.**
- [ ] **Step 6: Commit** `feat: comparar dois ou três ativos`.

### Task 4: Gráfico

**Files:** Create `web/app/comparar/GrowthChart.tsx`; Modify `web/app/comparar/page.tsx`, `web/e2e/comparar.spec.ts`

**Interfaces:**
- Produces: `GrowthChart({ points, labels }: { points: CommonGrowth["points"]; labels: string[] })`.

- [ ] **Step 1: e2e que falha:** o gráfico tem `role="img"` com rótulo que cita os ativos e o CDI; a legenda traz todos os nomes; em 375 px não há rolagem.
- [ ] **Step 2:** Esperado: FAIL.
- [ ] **Step 3: Implementar**, carregando antes a skill `dataviz`. Cada linha tem cor, traço e nome próprios; o CDI é tracejado; sem animação. Tooltip no padrão de `PriceChart.tsx`.
- [ ] **Step 4:** mesma verificação da Tarefa 3. Esperado: PASS.
- [ ] **Step 5: Testar pela interface**, também em escala de cinza.
- [ ] **Step 6: Commit** `feat: gráfico de R$ 1.000 no mesmo período`.

### Task 5: Entradas, documentação e publicação

**Files:** Modify `web/app/layout.tsx`, `web/app/conferir/page.tsx`, `web/app/dados/[ticker]/page.tsx`, `web/e2e/menu.spec.ts`, `web/e2e/comparar.spec.ts`, `README.md`, `docs/pesquisa/comparacao-com-outros-sites.md`

- [ ] **Step 1: e2e que falha:** "Comparar investimentos" no menu (nos dois tamanhos, e `menu.spec` passa a esperar nove links); "Comparar com outro" em Conferir e na página do ativo leva a `/comparar?a=…` já preenchido.
- [ ] **Step 2:** Esperado: FAIL.
- [ ] **Step 3: Implementar e documentar.** README em "Estado atual". Na pesquisa, a linha "Comparar dois ou três ativos" passa a ✓.
- [ ] **Step 4:** suíte completa e `pytest -m "not integration"`. Esperado: PASS, exceto "deleting the account", se a conta C ainda não existir.
- [ ] **Step 5: Testar pela interface.**
- [ ] **Step 6: Commit, push e CI verde.**
- [ ] **Step 7: Revisor novo** e uma passada de correção.
- [ ] **Step 8: [AUTOR] Aprovar o merge.** Depois: CI, Vercel e URL pública em navegador novo, nos dois tamanhos.
