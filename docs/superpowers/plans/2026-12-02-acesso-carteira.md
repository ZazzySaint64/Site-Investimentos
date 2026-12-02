# Acesso à carteira: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Um visitante monta a própria carteira sem conta, salva depois na conta, e chega a todas as telas pelo menu.

**Architecture:** Os lançamentos do visitante ficam no `localStorage`. Server Actions sem login validam e calculam com as funções que já existem, sem gravar. As telas da carteira escolhem entre conta e visitante pela sessão, e os formulários atuais recebem a função de salvar por prop.

**Tech Stack:** Next.js 16.4.5 (Server Actions, Cache Components), React 19.3, TypeScript, Tailwind 4, `node --test`, Playwright. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-02-acesso-carteira-design.md`

## Global Constraints

- Custo mensal zero. Nenhuma variável nova na Vercel. A chave secreta nunca entra em `web/`.
- Nenhuma migration: o banco não muda.
- `localStorage`, chave `carteira-visitante`, `version: 1`, até 2.000 lançamentos.
- Nada da conta é copiado para o `localStorage`. Nada do visitante é gravado sem clique.
- Quem tem cookie de sessão nunca vê a carteira de visitante.
- Mensagens de regra idênticas à tabela da seção 3 da spec.
- Aviso do visitante: o texto exato da seção 3 da spec.
- A carteira real nunca sugere comprar ou vender um ativo.
- Cada número traz uma frase simples. Toda tela informa a data dos dados. Todas funcionam em 375 px, sem rolagem horizontal.
- Antes de mexer em API do Next, ler o guia em `web/node_modules/next/dist/docs/`.
- Comandos de verificação param na primeira falha (`set -euo pipefail`), sem `| tail` que esconda o código de saída.
- Cada tarefa termina com teste pela interface. O `abrir-site.bat` a usar é o da pasta `.worktrees/acesso-carteira`.
- Commits e push só em `acesso-carteira`. Merge em `main` só com aprovação do autor.

## Review Focus

- `localStorage` bloqueado ou cheio: a tela avisa "Este navegador não deixou guardar a carteira." e não quebra (Tarefa 3).
- Conteúdo ilegível no `localStorage`: carteira vazia, sem erro na tela (Tarefa 1).
- Cookie de sessão vencido, ou cadastro ainda não confirmado: o primeiro vai a `/entrar`, o segundo continua visitante (Tarefa 2).
- Duas abas abertas: lançar na segunda não apaga o que a primeira lançou (Tarefa 3).
- Título do Tesouro, com hífen no código, salvo na conta: `importTransactionsAction` hoje recusa hífen (Tarefa 5).

## Preparação

- [ ] Na worktree `acesso-carteira`: `npm ci` em `web/`, e copiar `web/.env.local` da worktree `fase-3`, sem exibir o conteúdo. Esse arquivo é ignorado pelo Git e traz as contas de teste do e2e.
- [ ] Rodar `npm test`, `npm run lint`, `npx tsc --noEmit` e `npm run build`. Esperado: tudo passa antes da primeira mudança. Se a porta 3000 estiver ocupada, usar `E2E_PORT`.

---

### Task 1: Regras da carteira de visitante

**Files:**
- Create: `web/lib/guest-wallet.ts`, `web/lib/guest-wallet.test.ts`

**Interfaces:**
- Consumes: `Transaction` de `portfolio.ts`, `FixedIncome` de `fixed-income.ts`.
- Produces:
  - `GUEST_KEY = "carteira-visitante"`, `MAX_GUEST_ROWS = 2000`
  - `type GuestTransaction = { id: number; ticker: string; type: "buy" | "sell"; quantity: number; price: number; date: string }`
  - `type GuestWallet = { version: 1; transactions: GuestTransaction[]; fixedIncome: FixedIncome[] }`
  - `type GuestAsset = Transaction["asset"] & { holdable: boolean }`
  - `emptyWallet(): GuestWallet`
  - `asGuestWallet(value: unknown): GuestWallet | null`: confere cada campo, porque a Server Action recebe dados não confiáveis
  - `parseGuestWallet(raw: string | null): GuestWallet`
  - `nextId(rows: { id: number }[]): number`
  - `transactionProblem(input: Omit<GuestTransaction, "id" | "date"> & { date: string | null }, asset: GuestAsset | undefined, today: string): string | null`
  - `negativeProblem(rows: GuestTransaction[], splits: { date: string; ratio: number }[]): string | null`: linhas de um só ativo
  - `fixedIncomeProblem(input: Omit<FixedIncome, "id" | "start_date"> & { start_date: string | null }, firstCdi: string | null, today: string): string | null`
  - `roundTo(value: number, places: number): number`
  - `toTransactions(rows: GuestTransaction[], assets: Map<string, GuestAsset>): Transaction[]`: pula ativo ausente

- [ ] **Step 1: Teste que falha.** Um teste por linha da tabela da seção 3 da spec, com a mensagem inteira, e mais estes:

```ts
test("a sale before the purchase is refused with its date", () => {
  const rows = [
    { id: 1, ticker: "PETR4", type: "buy" as const, quantity: 10, price: 30, date: "2024-03-15" },
    { id: 2, ticker: "PETR4", type: "sell" as const, quantity: 10, price: 30, date: "2024-03-14" },
  ];
  assert.equal(
    negativeProblem(rows, []),
    "Esta operação deixaria a posição negativa em 14/03/2024. Confira as datas e as quantidades.",
  );
});

test("a split lets the person sell the new quantity, and a purchase counts before a sale on the same day", () => {
  const buy = { id: 2, ticker: "X", type: "buy" as const, quantity: 10, price: 30, date: "2024-03-15" };
  assert.equal(negativeProblem([buy, { ...buy, id: 3, type: "sell", quantity: 20, date: "2024-05-02" }], [{ date: "2024-05-01", ratio: 2 }]), null);
  assert.equal(negativeProblem([{ ...buy, id: 1, type: "sell" }, buy], []), null);
});

test("unreadable, old or oversized content is an empty wallet", () => {
  for (const raw of [null, "", "{", "[]", '{"version":2,"transactions":[],"fixedIncome":[]}', '{"version":1,"transactions":[{"id":1}],"fixedIncome":[]}']) {
    assert.deepEqual(parseGuestWallet(raw), emptyWallet());
  }
  const row = { id: 1, ticker: "PETR4", type: "buy", quantity: 1, price: 1, date: "2024-01-02" };
  assert.equal(asGuestWallet({ version: 1, transactions: Array(2001).fill(row), fixedIncome: [] }), null);
});

test("rows of an asset that left the catalog are skipped in the calculation", () => {
  const row = { id: 1, ticker: "SUMIU3", type: "buy" as const, quantity: 1, price: 1, date: "2024-01-02" };
  assert.deepEqual(toTransactions([row], new Map()), []);
});
```

- [ ] **Step 2:** `npm test`. Esperado: FAIL, módulo `guest-wallet.ts` não existe.
- [ ] **Step 3: Implementar.** O código de ativo aceito é `/^[A-Z0-9-]{4,20}$/`. `negativeProblem` ordena por data, tipo (`buy` antes) e `id`, multiplica a quantidade pelos `ratio` de data posterior à operação e recusa o primeiro saldo abaixo de `-1e-6`. O limite de 2.000 soma compras, vendas e renda fixa. Arredondar antes de comparar.
- [ ] **Step 4:** `npm test && npm run lint`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: regras da carteira de visitante`.

### Task 2: Sessão, leitura dos ativos e ações do visitante

**Files:**
- Create: `web/lib/session-cookie.ts`, `web/lib/session-cookie.test.ts`, `web/app/carteira/guest-actions.ts`
- Modify: `web/lib/supabase/server.ts`, `web/lib/data.ts`, `web/lib/data.test.ts`

**Interfaces:**
- Consumes: Task 1.
- Produces:
  - `hasSessionCookie(names: string[]): boolean`
  - `getVisitor(): Promise<"user" | "guest">` em `server.ts`; com cookie e sem usuário, faz `redirect("/entrar")`
  - `getTransactionAssets(tickers: string[]): Promise<Map<string, GuestAsset>>` em `data.ts`, sem filtro de `active`, com `cache: "no-store"`
  - Em `guest-actions.ts` (`"use server"`):
    - `guestAddTransaction(wallet: unknown, input: TransactionInput): Promise<{ ok: true; row: GuestTransaction } | { ok: false; message: string }>`
    - `guestAddFixedIncome(wallet: unknown, input: FixedIncomeInput): Promise<{ ok: true; row: FixedIncome } | { ok: false; message: string }>`
    - `guestCanDelete(wallet: unknown, id: number): Promise<ActionResult>`
    - `guestImport(wallet: unknown, rows: ImportRow[]): Promise<ImportResult & { rows: GuestTransaction[] }>`
    - `guestPanel(wallet: unknown): Promise<{ portfolio: Portfolio; income: Income | null; missing: string[] } | null>`: `missing` são os códigos fora do catálogo

- [ ] **Step 1: Teste que falha.**

```ts
test("only the session cookie counts, not the sign-up verifier", () => {
  assert.equal(hasSessionCookie(["sb-abc-auth-token"]), true);
  assert.equal(hasSessionCookie(["sb-abc-auth-token.0", "outro"]), true);
  assert.equal(hasSessionCookie(["sb-abc-auth-token-code-verifier"]), false);
  assert.equal(hasSessionCookie([]), false);
});
```

  Em `data.test.ts`, no padrão dos testes de lá: `getTransactionAssets(["PETR4", "TD-SELIC-20290301"])` pede `ticker=in.(PETR4,TD-SELIC-20290301)`, com `prices.limit=1`, `splits(date,ratio)` e `holdable`. Com lista vazia, não faz requisição.

- [ ] **Step 2:** `npm test`. Esperado: FAIL nas funções novas.
- [ ] **Step 3: Implementar.** Toda ação passa `wallet` por `asGuestWallet` e responde `GENERIC_SAVE_ERROR` (ou `null` em `guestPanel`) se vier `null`. Nenhuma ação chama `createClient`. `guestImport` usa `inSavingOrder` e aceita linha a linha, como `importTransactionsAction`. `guestPanel` usa `toTransactions`, `fixedIncomePositions`, `computePortfolio` e `getIncome`; só lê o CDI se houver renda fixa.
- [ ] **Step 4:** `npm test && npm run lint && npx tsc --noEmit`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: cálculo da carteira de visitante sem gravar`.

### Task 3: Painel e lançamentos sem conta

**Files:**
- Create: `web/components/useGuestWallet.ts`, `web/app/carteira/GuestWallet.tsx`, `web/app/carteira/lancar/GuestLaunch.tsx`, `web/e2e/visitante.spec.ts`
- Modify: `web/app/carteira/page.tsx`, `web/app/carteira/lancar/page.tsx`, `TransactionForm.tsx`, `FixedIncomeForm.tsx`, `web/e2e/conta.spec.ts`

**Interfaces:**
- Consumes: Tasks 1 e 2.
- Produces:
  - `useGuestWallet(): { wallet: GuestWallet | null; update: (change: (current: GuestWallet) => GuestWallet) => boolean; clear: () => boolean }`. `wallet` é `null` no servidor. `update` relê o `localStorage` antes de gravar. `false` quando o navegador recusa.
  - `TransactionForm` e `FixedIncomeForm` ganham a prop `action: (state: FormState, formData: FormData) => Promise<FormState>`.

- [ ] **Step 1: e2e que falha**, em `visitante.spec.ts`, sem usar contas de teste:
  - `a visitor launches a purchase and sees the wallet without an account`: compra de 10 PETR4 a 30 em 2024-03-15; o painel mostra Petrobras e o aviso da spec; depois de `page.reload()`, continua.
  - `an impossible sale shows the rule`: vender 11 mostra "Esta operação deixaria a posição negativa".
  - `fixed income works without an account`.
  - `two tabs do not erase each other`: duas páginas no mesmo contexto, uma lança PETR4 e a outra ITUB4; as duas aparecem.
  - `deleting and clearing empty the wallet`: "Apagar" e, depois, "Apagar tudo" com confirmação.
  - `a browser that refuses storage shows the notice`: `addInitScript` faz `Storage.prototype.setItem` lançar erro; aparece "Este navegador não deixou guardar a carteira."
  - `a broken session goes to the login page`: cookie `sb-teste-auth-token` inválido; `/carteira` termina em `/entrar`.
  - `the guest screens fit a phone`: 375 px em `/carteira` e `/carteira/lancar`.

  Em `conta.spec.ts`: o teste de visitante passa a esperar a carteira de visitante em `/carteira` e `/entrar` em `/questionario`; depois de sair da conta, `/carteira` mostra a carteira de visitante vazia, sem nada da conta.
- [ ] **Step 2:** `npm run test:e2e -- visitante conta`. Esperado: FAIL, porque `/carteira` vai a `/entrar`.
- [ ] **Step 3: Implementar.** As páginas chamam `getVisitor()` primeiro. `useGuestWallet` usa `useSyncExternalStore`, com o evento `storage` e um evento próprio para a mesma aba. O painel usa os componentes de `PortfolioPanel.tsx`, com "Calculando…" enquanto espera. Se `guestPanel` falhar, mostra "Não foi possível calcular agora." e "Tentar de novo", sem apagar nada. Os códigos em `missing` aparecem com "Ativo não encontrado." e botão Apagar. "Salvar na minha conta" aponta para `/entrar?criar=1`.
- [ ] **Step 4:** `npm test && npm run lint && npx tsc --noEmit && npm run build && npm run test:e2e -- visitante conta carteira`. Esperado: PASS.
- [ ] **Step 5: Testar pela interface.** `abrir-site.bat` da worktree, janela anônima: lançar, fechar e abrir a aba, vender demais, apagar tudo.
- [ ] **Step 6: Commit** `feat: carteira sem conta`.

### Task 4: Importar da B3 sem conta

**Files:**
- Modify: `web/app/carteira/importar/page.tsx`, `ImportForm.tsx`, `web/e2e/visitante.spec.ts`
- Create: `web/app/carteira/importar/GuestImport.tsx`

**Interfaces:**
- Consumes: `guestImport`, `useGuestWallet`.
- Produces: `ImportForm` ganha `save: (rows: ImportRow[]) => Promise<ImportResult>`.

- [ ] **Step 1: e2e que falha:** `a visitor imports the B3 statement once and not twice`, com `e2e/fixtures/negociacao.xlsx`, espelhando o teste de `carteira.spec.ts`.
- [ ] **Step 2:** `npm run test:e2e -- visitante`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** `existing` do visitante vem do `localStorage`. As linhas aceitas entram por um único `update`.
- [ ] **Step 4:** `npm run lint && npx tsc --noEmit && npm run test:e2e -- visitante carteira`. Esperado: PASS.
- [ ] **Step 5: Testar pela interface**, com o arquivo de exemplo, em janela anônima.
- [ ] **Step 6: Commit** `feat: importar o extrato da B3 sem conta`.

### Task 5: Entrada e salvar na conta

**Files:**
- Create: `web/app/carteira/SaveGuestWallet.tsx`, `web/lib/guest-save.ts`, `web/lib/guest-save.test.ts`
- Modify: `web/app/entrar/page.tsx`, `web/app/carteira/page.tsx`, `web/app/carteira/lancar/actions.ts`, `web/e2e/visitante.spec.ts`

**Interfaces:**
- Consumes: `alreadySaved`, `importTransactionsAction`, `useGuestWallet`.
- Produces:
  - `splitForSaving(wallet: GuestWallet, account: { transactions: Existing[]; fixedIncome: FixedIncome[] }): { transactions: GuestTransaction[]; fixedIncome: FixedIncome[]; repeated: { transactions: number[]; fixedIncome: number[] } }`, com `Existing` exportado de `b3-extract.ts`
  - `afterSaving(wallet: GuestWallet, removed: { transactions: number[]; fixedIncome: number[] }): GuestWallet`
  - `importFixedIncomeAction(rows: FixedIncome[]): Promise<{ saved: number; failed: { id: number; message: string }[] }>`

- [ ] **Step 1: Teste que falha**, em `guest-save.test.ts`:

```ts
test("a row equal to one in the account is repeated, and a second equal row still goes in", () => {
  const row = { id: 1, ticker: "PETR4", type: "buy" as const, quantity: 10, price: 30, date: "2024-03-15" };
  const wallet = { ...emptyWallet(), transactions: [row, { ...row, id: 2 }] };
  const plan = splitForSaving(wallet, { transactions: [row], fixedIncome: [] });
  assert.deepEqual(plan.repeated.transactions, [1]);
  assert.deepEqual(plan.transactions.map((item) => item.id), [2]);
});

test("fixed income is repeated only with the same name, value, rate, start and maturity", () => {
  const cdb = { id: 1, name: "CDB", principal: 1000, cdi_pct: 100, start_date: "2024-01-02", maturity: null, daily_liquidity: true };
  const account = { transactions: [], fixedIncome: [{ ...cdb, id: 90 }] };
  assert.deepEqual(splitForSaving({ ...emptyWallet(), fixedIncome: [cdb] }, account).repeated.fixedIncome, [1]);
  assert.deepEqual(splitForSaving({ ...emptyWallet(), fixedIncome: [{ ...cdb, principal: 999 }] }, account).repeated.fixedIncome, []);
});

test("refused rows stay in the browser", () => {
  const row = { id: 1, ticker: "PETR4", type: "buy" as const, quantity: 10, price: 30, date: "2024-03-15" };
  const left = afterSaving({ ...emptyWallet(), transactions: [row, { ...row, id: 2 }] }, { transactions: [1], fixedIncome: [] });
  assert.deepEqual(left.transactions.map((item) => item.id), [2]);
});
```

- [ ] **Step 2: e2e que falha**, com `skipWithoutUsers()` e a conta A:
  - `the visitor's launches are saved only after the click`: lança PETR4 e um título do Tesouro sem conta, entra, vê "Você tem 2 lançamentos neste navegador", nada na conta antes do clique, as duas posições depois, e o aviso some.
  - `discarding leaves the account as it was`.
  - `sign-in and sign-up are both visible`, e `/entrar?criar=1` põe "Criar conta" primeiro; "Continuar sem conta" leva a `/carteira`.
- [ ] **Step 3:** `npm test; npm run test:e2e -- visitante`. Esperado: FAIL nos testes novos.
- [ ] **Step 4: Implementar.** Em `importTransactionsAction`, o código aceito passa a `/^[A-Z0-9-]{4,20}$/`, e `line` recebe o `id` do visitante. `importFixedIncomeAction` exige usuário, aceita até 2.000 linhas e chama `addFixedIncome` uma a uma. "Descartar" pede confirmação. O resultado diz quantos foram salvos, quantos eram repetidos e, em cada recusado, o motivo do banco. Os `aria-label` "Entrar" e "Criar conta" dos formulários não mudam, porque `e2e/session.ts` depende deles.
- [ ] **Step 5:** `npm test && npm run lint && npx tsc --noEmit && npm run build && npm run test:e2e -- visitante conta carteira`. Esperado: PASS.
- [ ] **Step 6: Testar pela interface**, com uma conta de teste local.
- [ ] **Step 7: Commit** `feat: salvar a carteira de visitante na conta`.

### Task 6: Menu

**Files:**
- Create: `web/components/SiteMenu.tsx`, `web/e2e/menu.spec.ts`
- Modify: `web/app/layout.tsx`, `web/app/globals.css`

**Interfaces:**
- Produces: `SiteMenu({ label, links }: { label: string; links: { href: string; label: string }[] })`, com `popover="auto"` nativo, abaixo do topo.

- [ ] **Step 1: e2e que falha:**
  - `every tool is reachable from the menu`: no computador, "Aprender" abre os cinco links da spec; cada um leva à sua rota.
  - `the phone menu fits one line`: em 375 px, "Menu" e "Minha carteira" visíveis, topo com 56 px, sem rolagem horizontal, e o menu lista os oito links.
  - `the menu closes on link, Esc and outside click`.
- [ ] **Step 2:** `npm run test:e2e -- menu`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** `--header-height: 3.5rem` em todas as larguras. Cada link fecha o popover no clique. Manter o rótulo "Principal" do `nav` e o link "Minha carteira", usados por `carteira.spec.ts`.
- [ ] **Step 4:** `npm run lint && npx tsc --noEmit && npm run build && npm run test:e2e`. Esperado: PASS, exceto falha já existente em `main`, que precisa ser mostrada igual antes da mudança.
- [ ] **Step 5: Testar pela interface**, no computador e em 375 px, inclusive a planta do início, que usa `--header-height`.
- [ ] **Step 6: Commit** `feat: menu com todas as telas`.

### Task 7: Início, documentação e publicação

**Files:**
- Modify: `web/app/GrowthJourney.tsx`, `web/app/page.tsx`, `web/e2e/visitante.spec.ts`, `README.md`, `docs/superpowers/specs/2026-11-03-site-investimentos-design.md`

- [ ] **Step 1: e2e que falha:** `the first screen leads to the wallet`: o link "Montar minha carteira, sem criar conta" está na primeira etapa e leva a `/carteira`. Em 375×667 e 360×740, o texto da etapa termina acima dos botões, sem sobreposição. Nenhum link de `/` aponta para `/entrar`.
- [ ] **Step 2:** `npm run test:e2e -- visitante`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Os dois `href="/entrar"` de `page.tsx` passam a `/carteira`. O texto "Crie sua carteira com e-mail e senha…" vira "Monte sua carteira agora, sem criar conta. Se quiser guardar, crie uma conta depois.". O cartão "Sua própria carteira" diz que não precisa de conta.
- [ ] **Step 4: Documentar.** README: carteira sem conta em "Estado atual". Spec do site: uma linha em "Decisões" com link para a spec deste acesso.
- [ ] **Step 5:** suíte completa (`npm test`, lint, `tsc`, build, e2e) e `pytest -m "not integration"` em `jobs/`, pela `.venv`. Esperado: PASS.
- [ ] **Step 6: Testar pela interface**, do início até a carteira.
- [ ] **Step 7: Commit** `feat: início leva à carteira sem conta` e push. Conferir no GitHub que o CI de `acesso-carteira` está verde.
- [ ] **Step 8: Revisão** da branch inteira por revisor novo, e uma passada de correção.
- [ ] **Step 9: [AUTOR] Aprovar o merge** em `main`.
- [ ] **Step 10:** depois do merge, conferir CI e Vercel e repetir na URL pública, em navegador novo: lançar, recarregar, importar, vender demais, menu no computador e em 375 px.
- [ ] **Step 11: [AUTOR] Testar em celular real** e o cadastro com confirmação por e-mail, que depende do SMTP.
