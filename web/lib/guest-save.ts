// What happens to the launches of the browser when the person saves them in the account. Pure.

import { alreadySaved, type Existing } from "./b3-extract.ts";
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

/** The refused rows stay in the browser. */
export function afterSaving(wallet: GuestWallet, removed: GuestIds): GuestWallet {
  return {
    ...wallet,
    transactions: wallet.transactions.filter((row) => !removed.transactions.includes(row.id)),
    fixedIncome: wallet.fixedIncome.filter((row) => !removed.fixedIncome.includes(row.id)),
  };
}
