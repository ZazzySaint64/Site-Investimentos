// What happens to the launches of the browser when the person saves them in the account. Pure.

import { alreadySaved, inSavingOrder, operationKey, type Existing } from "./b3-extract.ts";
import type { FixedIncome } from "./fixed-income.ts";
import type { GuestTransaction, GuestWallet } from "./guest-wallet.ts";

export type GuestIds = { transactions: number[]; fixedIncome: number[] };

const key = (item: FixedIncome) =>
  JSON.stringify([item.name, item.principal, item.cdi_pct, item.start_date, item.maturity]);

/** Separates what is new from what the account already has, matched one to one. */
export function splitForSaving(
  wallet: GuestWallet,
  account: { transactions: Existing[]; fixedIncome: FixedIncome[] },
): { transactions: GuestTransaction[]; fixedIncome: FixedIncome[]; repeated: GuestIds } {
  const same = alreadySaved(
    wallet.transactions.map(({ id, ...row }) => ({ ...row, line: id })),
    account.transactions,
  );
  const left = new Map<string, number>();
  for (const item of account.fixedIncome) left.set(key(item), (left.get(key(item)) ?? 0) + 1);
  const sameFixed = new Set<number>();
  for (const item of wallet.fixedIncome) {
    const count = left.get(key(item)) ?? 0;
    if (count === 0) continue;
    sameFixed.add(item.id);
    left.set(key(item), count - 1);
  }
  return {
    transactions: wallet.transactions.filter((row) => !same.has(row.id)),
    fixedIncome: wallet.fixedIncome.filter((row) => !sameFixed.has(row.id)),
    repeated: { transactions: [...same], fixedIncome: [...sameFixed] },
  };
}

/**
 * The next rows to save, oldest first. Equal rows travel together: the account is compared one to one,
 * so a second equal row in a later batch would look already saved.
 */
export function nextBatch(wallet: GuestWallet, skip: GuestIds, size: number): GuestWallet {
  const ordered = inSavingOrder(
    wallet.transactions
      .filter((row) => !skip.transactions.includes(row.id))
      .map((row) => ({ ...row, line: row.id })),
  );
  const chosen = new Set(ordered.slice(0, size).map(operationKey));
  if (chosen.size) {
    const ids = new Set(ordered.filter((row) => chosen.has(operationKey(row))).map((row) => row.id));
    const transactions = ordered
      .filter((row) => ids.has(row.id))
      .map((row) => wallet.transactions.find((item) => item.id === row.id)!);
    return { version: 1, transactions, fixedIncome: [] };
  }
  const fixed = wallet.fixedIncome.filter((row) => !skip.fixedIncome.includes(row.id));
  const chosenFixed = new Set(fixed.slice(0, size).map(key));
  return {
    version: 1,
    transactions: [],
    fixedIncome: fixed.filter((row) => chosenFixed.has(key(row))),
  };
}

/** Takes out what was sent and accepted. A row that another tab changed meanwhile stays. */
export function afterSaving(wallet: GuestWallet, sent: GuestWallet, removed: GuestIds): GuestWallet {
  const gone = (rows: { id: number }[], ids: number[]) =>
    new Set(rows.filter((row) => ids.includes(row.id)).map((row) => JSON.stringify(row)));
  const transactions = gone(sent.transactions, removed.transactions);
  const fixedIncome = gone(sent.fixedIncome, removed.fixedIncome);
  return {
    ...wallet,
    transactions: wallet.transactions.filter((row) => !transactions.has(JSON.stringify(row))),
    fixedIncome: wallet.fixedIncome.filter((row) => !fixedIncome.has(JSON.stringify(row))),
  };
}
