"use server";

// For people without an account. Every value arrives from anyone, so it is checked again here.
// These actions read public data only and never write.

import { GENERIC_SAVE_ERROR, type ActionResult } from "@/lib/action-result";
import { inSavingOrder } from "@/lib/b3-extract";
import { getCdiHistory, getTransactionAssets } from "@/lib/data";
import { fixedIncomePositions, type FixedIncome } from "@/lib/fixed-income";
import {
  asGuestWallet,
  fixedIncomeProblem,
  MAX_GUEST_ROWS,
  negativeProblem,
  GUEST_FULL,
  nextId,
  roundTo,
  toTransactions,
  transactionProblem,
  type GuestAsset,
  type GuestTransaction,
  type GuestWallet,
} from "@/lib/guest-wallet";
import { getIncome, type Income } from "@/lib/income";
import { todayInBrazil } from "@/lib/phrases";
import { computePortfolio, hasLaterSplit, type Portfolio } from "@/lib/portfolio";
import type { FixedIncomeInput, TransactionInput } from "@/lib/wallet";
import type { ImportResult, ImportRow } from "./lancar/actions";

type Refused = { ok: false; message: string };
type Added<Row> = { ok: true; row: Row } | Refused;

function refuse(message: string): Refused {
  return { ok: false, message };
}

function isFull(wallet: GuestWallet): boolean {
  return wallet.transactions.length + wallet.fixedIncome.length >= MAX_GUEST_ROWS;
}

function tryTransaction(
  rows: GuestTransaction[],
  input: TransactionInput,
  assets: Map<string, GuestAsset>,
): Added<GuestTransaction> {
  const ticker = String(input.ticker).trim().toUpperCase();
  if (input.type !== "buy" && input.type !== "sell") return refuse("Operação inválida.");
  const candidate = {
    ticker,
    type: input.type,
    quantity: Number(input.quantity),
    price: Number(input.price),
    date: input.date,
  };
  const asset = assets.get(ticker);
  const problem = transactionProblem(candidate, asset, todayInBrazil());
  if (problem || !asset || candidate.date === null) return refuse(problem ?? GENERIC_SAVE_ERROR);
  const row: GuestTransaction = {
    ...candidate,
    id: nextId(rows),
    date: candidate.date,
    quantity: roundTo(candidate.quantity, 6),
    price: roundTo(candidate.price, 6),
  };
  const negative = negativeProblem(
    [...rows.filter((other) => other.ticker === ticker), row],
    asset.splits,
  );
  return negative ? refuse(negative) : { ok: true, row };
}

export async function guestAddTransaction(
  wallet: unknown,
  input: TransactionInput,
): Promise<Added<GuestTransaction>> {
  const guest = asGuestWallet(wallet);
  if (!guest) return refuse(GENERIC_SAVE_ERROR);
  if (isFull(guest)) return refuse(GUEST_FULL);
  try {
    const assets = await getTransactionAssets([String(input.ticker).trim().toUpperCase()]);
    return tryTransaction(guest.transactions, input, assets);
  } catch {
    return refuse(GENERIC_SAVE_ERROR);
  }
}

export async function guestAddFixedIncome(
  wallet: unknown,
  input: FixedIncomeInput,
): Promise<Added<FixedIncome>> {
  const guest = asGuestWallet(wallet);
  if (!guest) return refuse(GENERIC_SAVE_ERROR);
  if (isFull(guest)) return refuse(GUEST_FULL);
  try {
    const candidate = {
      name: String(input.name).trim(),
      principal: Number(input.principal),
      cdi_pct: Number(input.cdi_pct),
      start_date: input.start_date,
      maturity: input.maturity,
      daily_liquidity: input.daily_liquidity === true,
    };
    const firstCdi = (await getCdiHistory())[0]?.date ?? null;
    const problem = fixedIncomeProblem(candidate, firstCdi, todayInBrazil());
    if (problem || candidate.start_date === null) return refuse(problem ?? GENERIC_SAVE_ERROR);
    return {
      ok: true,
      row: {
        ...candidate,
        id: nextId(guest.fixedIncome),
        start_date: candidate.start_date,
        principal: roundTo(candidate.principal, 2),
        cdi_pct: roundTo(candidate.cdi_pct, 4),
      },
    };
  } catch {
    return refuse(GENERIC_SAVE_ERROR);
  }
}

/** Deleting a purchase cannot leave a later sale without shares. */
export async function guestCanDelete(wallet: unknown, id: number): Promise<ActionResult> {
  const guest = asGuestWallet(wallet);
  if (!guest) return refuse(GENERIC_SAVE_ERROR);
  const row = guest.transactions.find((item) => item.id === id);
  if (!row) return refuse("Lançamento não encontrado.");
  try {
    const asset = (await getTransactionAssets([row.ticker])).get(row.ticker);
    const rest = guest.transactions.filter((item) => item.ticker === row.ticker && item.id !== id);
    const negative = asset ? negativeProblem(rest, asset.splits) : null;
    return negative ? refuse(negative) : { ok: true };
  } catch {
    return refuse(GENERIC_SAVE_ERROR);
  }
}

/** Accepts each row in date order, purchases first on the same day. A failed row does not stop the rest. */
export async function guestImport(
  wallet: unknown,
  rows: ImportRow[],
): Promise<ImportResult & { rows: GuestTransaction[] }> {
  const guest = asGuestWallet(wallet);
  const refuseAll = (message: string) => ({
    saved: 0,
    failed: rows.map(({ line }) => ({ line, message })),
    rows: [],
  });
  if (!Array.isArray(rows) || rows.length > MAX_GUEST_ROWS) {
    return { saved: 0, failed: [{ line: 0, message: GENERIC_SAVE_ERROR }], rows: [] };
  }
  if (!guest) return refuseAll(GENERIC_SAVE_ERROR);
  if (guest.transactions.length + guest.fixedIncome.length + rows.length > MAX_GUEST_ROWS) {
    return refuseAll(GUEST_FULL);
  }
  try {
    const assets = await getTransactionAssets(rows.map((row) => String(row.ticker)));
    const accepted: GuestTransaction[] = [];
    const failed: ImportResult["failed"] = [];
    for (const row of inSavingOrder(rows)) {
      const outcome = tryTransaction([...guest.transactions, ...accepted], row, assets);
      if (outcome.ok) accepted.push(outcome.row);
      else failed.push({ line: row.line, message: outcome.message });
    }
    return { saved: accepted.length, failed, rows: accepted };
  } catch {
    return refuseAll(GENERIC_SAVE_ERROR);
  }
}

/** Null when the figures could not be calculated. `missing` are tickers that left the catalog. */
export async function guestPanel(
  wallet: unknown,
): Promise<{ portfolio: Portfolio; income: Income | null; missing: string[] } | null> {
  const guest = asGuestWallet(wallet);
  if (!guest) return null;
  try {
    const tickers = [...new Set(guest.transactions.map((row) => row.ticker))];
    const [assets, cdi] = await Promise.all([
      getTransactionAssets(tickers),
      guest.fixedIncome.length ? getCdiHistory() : [],
    ]);
    const transactions = toTransactions(guest.transactions, assets);
    const today = todayInBrazil();
    const portfolio = computePortfolio(
      transactions,
      fixedIncomePositions(guest.fixedIncome, cdi, today),
    );
    return {
      portfolio,
      income: transactions.length ? await getIncome(transactions, portfolio, today) : null,
      missing: tickers.filter((ticker) => !assets.has(ticker)),
    };
  } catch {
    return null;
  }
}

/** Ids of the launches whose quantity changed later, for the note in the list. */
export async function guestSplitLaunches(wallet: unknown): Promise<number[]> {
  const guest = asGuestWallet(wallet);
  if (!guest) return [];
  try {
    const assets = await getTransactionAssets(guest.transactions.map((row) => row.ticker));
    return toTransactions(guest.transactions, assets).filter(hasLaterSplit).map((row) => row.id);
  } catch {
    return [];
  }
}
