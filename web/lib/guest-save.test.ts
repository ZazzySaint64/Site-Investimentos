import assert from "node:assert/strict";
import { test } from "node:test";
import { afterSaving, splitForSaving } from "./guest-save.ts";
import { emptyWallet } from "./guest-wallet.ts";

test("a row equal to one in the account is repeated, and a second equal row still goes in", () => {
  const row = { id: 1, ticker: "PETR4", type: "buy" as const, quantity: 10, price: 30, date: "2024-03-15" };
  const wallet = { ...emptyWallet(), transactions: [row, { ...row, id: 2 }] };
  const plan = splitForSaving(wallet, { transactions: [row], fixedIncome: [] });
  assert.deepEqual(plan.repeated.transactions, [1]);
  assert.deepEqual(plan.transactions.map((item) => item.id), [2]);
});

test("fixed income is repeated only with the same name, value, rate, start and maturity", () => {
  const cdb = {
    id: 1,
    name: "CDB",
    principal: 1000,
    cdi_pct: 100,
    start_date: "2024-01-02",
    maturity: null,
    daily_liquidity: true,
  };
  const account = { transactions: [], fixedIncome: [{ ...cdb, id: 90 }] };
  assert.deepEqual(splitForSaving({ ...emptyWallet(), fixedIncome: [cdb] }, account).repeated.fixedIncome, [1]);
  assert.deepEqual(
    splitForSaving({ ...emptyWallet(), fixedIncome: [{ ...cdb, principal: 999 }] }, account).repeated.fixedIncome,
    [],
  );
  const twice = splitForSaving({ ...emptyWallet(), fixedIncome: [cdb, { ...cdb, id: 2 }] }, account);
  assert.deepEqual(twice.repeated.fixedIncome, [1]);
  assert.deepEqual(twice.fixedIncome.map((item) => item.id), [2]);
});

test("refused rows stay in the browser", () => {
  const row = { id: 1, ticker: "PETR4", type: "buy" as const, quantity: 10, price: 30, date: "2024-03-15" };
  const left = afterSaving(
    { ...emptyWallet(), transactions: [row, { ...row, id: 2 }] },
    { transactions: [1], fixedIncome: [] },
  );
  assert.deepEqual(left.transactions.map((item) => item.id), [2]);
});
