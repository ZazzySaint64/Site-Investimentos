import assert from "node:assert/strict";
import { test } from "node:test";
import {
  asGuestWallet,
  changeGuestWallet,
  emptyWallet,
  fixedIncomeProblem,
  negativeProblem,
  nextId,
  parseGuestWallet,
  roundTo,
  toTransactions,
  transactionProblem,
  type GuestAsset,
} from "./guest-wallet.ts";

const TODAY = "2026-12-02";
const asset: GuestAsset = {
  ticker: "PETR4",
  name: "Petrobras PN",
  class: "acao_br",
  sector: null,
  active: true,
  holdable: true,
  prices: [{ close: 40, date: "2026-12-01" }],
  splits: [],
};
const input = { ticker: "PETR4", type: "buy" as const, quantity: 10, price: 30, date: "2024-03-15" };
const fixed = {
  name: "CDB",
  principal: 1000,
  cdi_pct: 100,
  start_date: "2024-01-02",
  maturity: null as string | null,
  daily_liquidity: true,
};

test("a valid launch has no problem", () => {
  assert.equal(transactionProblem(input, asset, TODAY), null);
  assert.equal(transactionProblem({ ...input, date: TODAY }, asset, TODAY), null);
  assert.equal(fixedIncomeProblem(fixed, "2016-01-04", TODAY), null);
});

test("an unknown asset is refused", () => {
  assert.equal(transactionProblem(input, undefined, TODAY), "Ativo não encontrado.");
});

test("an asset that cannot be held is refused", () => {
  assert.equal(
    transactionProblem(input, { ...asset, holdable: false }, TODAY),
    "Este ativo não pode entrar na carteira.",
  );
});

test("quantity must be above zero and below 100 billion, after rounding", () => {
  for (const quantity of [0, -1, 0.0000001, 1e11 + 1, NaN]) {
    assert.equal(
      transactionProblem({ ...input, quantity }, asset, TODAY),
      "Informe uma quantidade maior que zero e menor que 100 bilhões.",
    );
  }
});

test("price must be above zero and below 100 billion, after rounding", () => {
  for (const price of [0, -1, 0.0000001, 1e11 + 1, NaN]) {
    assert.equal(
      transactionProblem({ ...input, price }, asset, TODAY),
      "Informe um preço maior que zero e menor que 100 bilhões.",
    );
  }
});

test("the date must exist and not be in the future", () => {
  for (const date of [null, "2026-12-03", "2024-02-31", "ontem"]) {
    assert.equal(
      transactionProblem({ ...input, date }, asset, TODAY),
      "Informe uma data que não esteja no futuro.",
    );
  }
});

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
  assert.equal(
    negativeProblem([buy, { ...buy, id: 3, type: "sell", quantity: 20, date: "2024-05-02" }], [
      { date: "2024-05-01", ratio: 2 },
    ]),
    null,
  );
  assert.equal(negativeProblem([{ ...buy, id: 1, type: "sell" }, buy], []), null);
});

test("fixed income needs a name of up to 80 characters", () => {
  for (const name of ["", "   ", "a".repeat(81)]) {
    assert.equal(fixedIncomeProblem({ ...fixed, name }, null, TODAY), "Informe um nome de até 80 caracteres.");
  }
});

test("fixed income needs a value above zero and below 100 billion", () => {
  for (const principal of [0, 0.004, -1, 1e11 + 1, NaN]) {
    assert.equal(
      fixedIncomeProblem({ ...fixed, principal }, null, TODAY),
      "Informe um valor maior que zero e menor que 100 bilhões.",
    );
  }
});

test("fixed income needs a CDI rate between 0 and 1000", () => {
  for (const cdi_pct of [0, 1000.1, NaN]) {
    assert.equal(
      fixedIncomeProblem({ ...fixed, cdi_pct }, null, TODAY),
      "Informe um percentual do CDI entre 0 e 1000.",
    );
  }
});

test("fixed income start must exist and not be in the future", () => {
  for (const start_date of [null, "2026-12-03"]) {
    assert.equal(
      fixedIncomeProblem({ ...fixed, start_date }, null, TODAY),
      "Informe uma data de início que não esteja no futuro.",
    );
  }
});

test("fixed income cannot start before the first CDI", () => {
  assert.equal(
    fixedIncomeProblem({ ...fixed, start_date: "2015-12-31" }, "2016-01-04", TODAY),
    "Só há CDI a partir de 04/01/2016.",
  );
});

test("fixed income must mature after it starts", () => {
  assert.equal(
    fixedIncomeProblem({ ...fixed, maturity: "2024-01-02" }, null, TODAY),
    "O vencimento precisa ser depois do início.",
  );
});

test("unreadable, old or oversized content is an empty wallet", () => {
  for (const raw of [
    null,
    "",
    "{",
    "[]",
    '{"version":2,"transactions":[],"fixedIncome":[]}',
    '{"version":1,"transactions":[{"id":1}],"fixedIncome":[]}',
  ]) {
    assert.deepEqual(parseGuestWallet(raw), emptyWallet());
  }
  const row = { id: 1, ticker: "PETR4", type: "buy", quantity: 1, price: 1, date: "2024-01-02" };
  assert.equal(asGuestWallet({ version: 1, transactions: Array(2001).fill(row), fixedIncome: [] }), null);
});

test("a saved wallet is read back as it was", () => {
  const wallet = {
    version: 1 as const,
    transactions: [{ id: 1, ...input, ticker: "TD-SELIC-20290301" }],
    fixedIncome: [{ id: 1, ...fixed }],
  };
  assert.deepEqual(parseGuestWallet(JSON.stringify(wallet)), wallet);
});

test("rows of an asset that left the catalog are skipped in the calculation", () => {
  const row = { id: 1, ticker: "SUMIU3", type: "buy" as const, quantity: 1, price: 1, date: "2024-01-02" };
  assert.deepEqual(toTransactions([row], new Map()), []);
  assert.equal(toTransactions([{ ...row, ticker: "PETR4" }], new Map([["PETR4", asset]]))[0].asset.name, "Petrobras PN");
});

test("ids do not repeat after a deletion and numbers follow the database places", () => {
  assert.equal(nextId([]), 1);
  assert.equal(nextId([{ id: 4 }, { id: 2 }]), 5);
  assert.equal(roundTo(1.23456789, 6), 1.234568);
});

test("a change that could not be read back is refused, so a full wallet is never erased", () => {
  const row = { id: 1, ticker: "PETR4", type: "buy" as const, quantity: 1, price: 1, date: "2024-01-02" };
  const full = JSON.stringify({ ...emptyWallet(), transactions: Array(2000).fill(row) });
  const add = (wallet: ReturnType<typeof emptyWallet>) => ({ ...wallet, transactions: [...wallet.transactions, row] });
  assert.equal(changeGuestWallet(full, add), null);
  assert.equal(changeGuestWallet(null, add)?.transactions.length, 1);
});
