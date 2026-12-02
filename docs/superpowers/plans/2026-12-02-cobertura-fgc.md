# Cobertura do FGC: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A carteira mostra, por instituição, quanto da renda fixa passa do limite do FGC, com conta e sem conta.

**Architecture:** Duas colunas opcionais em `fixed_income`. Uma função pura soma por instituição. Uma seção partilhada mostra o resultado no painel da conta e no do visitante.

**Tech Stack:** Postgres (Supabase), Next.js 16.4.5, TypeScript, `node --test`, Playwright, Python 3.12 com `pytest`. Nenhuma dependência nova.

**Spec:** `docs/superpowers/specs/2026-12-02-cobertura-fgc-design.md`

**Começa depois** do merge de `2026-12-02-comparar-ativos.md`, em branch nova `cobertura-fgc` a partir de `main`.

## Global Constraints

- Custo zero. A chave secreta nunca entra em `web/`.
- A migration vai ao banco **antes** do site. Site no ar continua salvando durante a troca.
- Aplicar a migration e rodar testes `integration` no banco real: só depois do OK do autor, na sessão principal, com segredos ocultos na saída. Nunca por subagente.
- Carteira guardada no navegador com `version: 1` e sem os campos novos continua abrindo, com os campos nulos.
- Textos e mensagens exatamente como nas seções 4 e 6 da spec. Sem sugerir tirar ou mudar dinheiro.
- Tudo funciona em 375 px. Verificações param na primeira falha.
- Commits e push só em `cobertura-fgc`. Merge em `main` só com aprovação do autor.

## Review Focus

- Carteira antiga do navegador: abrir, lançar e salvar na conta sem perder nada (Tarefa 2).
- Nome com acento, maiúscula, espaço duplo ou só espaços: agrupa ou conta como não informado (Tarefa 1).
- Exatamente R$ 250.000,00 e um centavo a mais: só o segundo fica fora (Tarefa 1).
- Site antigo no ar com banco novo: lançamento de renda fixa continua salvando (Tarefa 3).
- Renda fixa vencida e valor sem CDI: não entra, ou mostra o que dá para saber (Tarefa 1).

---

### Task 1: Soma por instituição

**Files:** Create `web/lib/fgc.ts`, `web/lib/fgc.test.ts`; Modify `web/lib/fixed-income.ts`

**Interfaces:**
- Produces:
  - `FixedIncome` ganha `institution: string | null` e `kind: FixedIncomeKind | null`; `type FixedIncomeKind = "cdb" | "lci" | "lc" | "outro"`
  - `FGC_LIMIT = 250000`, `institutionKey(name: string): string`
  - `type FgcCoverage = { institutions: { name: string; total: number; covered: number; outside: number }[]; noGuarantee: { name: string; total: number }[]; unknown: { name: string; total: number }[] }`
  - `fgcCoverage(rows: FixedIncome[], cdi: { date: string; value: number }[], today: string): FgcCoverage`

- [ ] **Step 1: Teste que falha.** `institutionKey("  Banco  X ")` igual a `institutionKey("banco x")`, e `"Itaú"` igual a `"itau"`; dois CDBs de R$ 200 mil do mesmo banco, sem CDI, dão `total` 400000, `covered` 250000 e `outside` 150000; R$ 250.000,00 dá `outside` 0 e R$ 250.000,01 dá 0,01; `outro` vai para `noGuarantee`; sem tipo, sem instituição ou só espaços vai para `unknown`; vencido em `today` ou antes não entra; o nome exibido é o do primeiro lançamento; ordem alfabética, não por valor.
- [ ] **Step 2:** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar** com `fixedIncomeValue`.
- [ ] **Step 4:** `npm test && npx tsc --noEmit`. Esperado: PASS; o `tsc` aponta quem constrói `FixedIncome`, e esses pontos recebem `null` aqui.
- [ ] **Step 5: Commit** `feat: soma da renda fixa por instituição`.

### Task 2: Visitante e formulário

**Files:** Modify `web/lib/guest-wallet.ts`, `web/lib/guest-save.ts`, `web/lib/launch-form.ts`, `web/lib/wallet.ts` (só o tipo `FixedIncomeInput`), `web/app/carteira/lancar/FixedIncomeForm.tsx`, `LaunchLists.tsx`, `web/app/carteira/guest-actions.ts`, testes ao lado, `web/e2e/visitante.spec.ts`

**Interfaces:**
- Produces: `FixedIncomeInput` com `institution: string | null` e `kind: FixedIncomeKind | null`; `asGuestWallet` completa com `null` o que falta; `fixedIncomeProblem` recusa nome de instituição com mais de 80 e tipo fora da lista; a chave de repetido inclui os dois campos; `guestPanel` devolve `fgc: FgcCoverage`.

- [ ] **Step 1: Teste que falha.** Carteira `version: 1` sem os campos abre com `null` em ambos e mantém os lançamentos; instituição de 81 caracteres e tipo `"xyz"` dão as mensagens da spec; duas rendas fixas iguais com instituições diferentes não são repetidas. e2e: visitante lança CDB com instituição e tipo, e os dois aparecem na lista de "Suas rendas fixas".
- [ ] **Step 2:** `npm test; npx playwright test visitante.spec`. Esperado: FAIL nos novos.
- [ ] **Step 3: Implementar.** Campo em branco vira `null`.
- [ ] **Step 4:** `npm test && npm run lint && npx tsc --noEmit`. Esperado: PASS.
- [ ] **Step 5: Commit** `feat: instituição e tipo na renda fixa sem conta`.

### Task 3: Banco

**Files:** Create `supabase/migrations/20261202000000_fixed_income_issuer.sql`; Modify `jobs/tests/test_user_data_integration.py`, `web/lib/wallet.ts`, `web/app/carteira/lancar/actions.ts`

**Interfaces:**
- Produces: colunas `institution text` e `kind text`; `public.add_fixed_income(p_name text, p_principal numeric, p_cdi_pct numeric, p_start_date date, p_maturity date, p_daily_liquidity boolean, p_institution text default null, p_kind text default null) returns bigint`.

- [ ] **Step 1: Teste que falha:** em `test_user_data_integration.py`, com a marca `integration`: salvar com e sem os campos novos; instituição de 81 caracteres; tipo inválido; chamada com os parâmetros antigos continua salvando.
- [ ] **Step 2: Migration.** Uma transação: colunas com `check` (80 caracteres; `kind in ('cdb','lci','lc','outro')`), `drop function` da assinatura antiga, função nova com as mensagens da spec e as regras atuais sem mudança, `revoke` de `public, anon`, `grant` a `authenticated`, `notify pgrst, 'reload schema'`.
- [ ] **Step 3: [AUTOR] Autorizar** a migration no banco real e a execução dos testes `integration`, que criam e apagam contas de teste com a chave secreta.
- [ ] **Step 4: Aplicar** com `npx supabase@latest db push --db-url "$DATABASE_URL"`, por script que lê `.env` da raiz e oculta o valor; antes, `--dry-run`. Esperado: só esta migration.
- [ ] **Step 5:** rodar os testes `integration` de dados do usuário. Esperado: PASS. Site no ar: lançar renda fixa com conta de teste local ainda salva.
- [ ] **Step 6: Implementar** em `wallet.ts` (leitura e RPC) e nas ações. `npm test && npm run lint && npx tsc --noEmit && npm run build`. Esperado: PASS.
- [ ] **Step 7: Commit** `feat: instituição e tipo da renda fixa no banco`.

### Task 4: Seção no painel e publicação

**Files:** Create `web/components/FgcSection.tsx`; Modify `web/app/carteira/page.tsx`, `web/app/carteira/GuestWallet.tsx`, `web/e2e/visitante.spec.ts`, `web/e2e/carteira.spec.ts`, `README.md`, `docs/pesquisa/comparacao-com-outros-sites.md`

**Interfaces:**
- Consumes: `FgcCoverage`.
- Produces: `FgcSection({ coverage }: { coverage: FgcCoverage })`, que não mostra nada sem renda fixa.

- [ ] **Step 1: e2e que falha:** dois CDBs de R$ 200 mil, "Banco X" e "banco x", mostram uma linha e o valor fora do limite; um sem instituição mostra "não dá para saber"; tipo "Outro, sem FGC" mostra "sem FGC"; os textos da seção 6 da spec e o link do FGC estão na tela; nada aparece sem renda fixa; 375 px sem rolagem; mesmo fluxo com conta A.
- [ ] **Step 2:** Esperado: FAIL.
- [ ] **Step 3: Implementar e documentar.**
- [ ] **Step 4:** suíte completa. Esperado: PASS, exceto o que já falha em `main`, mostrado igual antes.
- [ ] **Step 5: Testar pela interface**, com conta e sem conta.
- [ ] **Step 6: Commit, push, CI, revisor novo** e uma passada de correção.
- [ ] **Step 7: [AUTOR] Aprovar o merge.** Depois: CI, Vercel e URL pública em navegador novo, com uma carteira de navegador criada antes da mudança.
