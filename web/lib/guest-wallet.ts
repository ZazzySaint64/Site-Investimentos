// The wallet of a person without an account. It lives in the browser; nothing here writes to the database.
// The rules and messages repeat the SQL functions in supabase/migrations/20261104000000_user_data.sql.

import type { FixedIncome } from "./fixed-income.ts";
import { formatDate } from "./phrases.ts";
import type { Transaction } from "./portfolio.ts";

export const GUEST_KEY = "carteira-visitante";
export const MAX_GUEST_ROWS = 2000;
export const GUEST_FULL = `Este navegador guarda até ${MAX_GUEST_ROWS} lançamentos.`;

export type GuestTransaction = {
  id: number;
  ticker: string;
  type: "buy" | "sell";
  quantity: number;
  price: number;
  date: string;
};

export type GuestWallet = { version: 1; transactions: GuestTransaction[]; fixedIncome: FixedIncome[] };

export type GuestAsset = Transaction["asset"] & { holdable: boolean };

const TICKER = /^[A-Z0-9-]{4,20}$/;
const LIMIT = 1e11;
const NEGATIVE = -1e-6;

export function emptyWallet(): GuestWallet {
  return { version: 1, transactions: [], fixedIncome: [] };
}

export function roundTo(value: number, places: number): number {
  return Number(value.toFixed(places));
}

function isDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return !Number.isNaN(time) && new Date(time).toISOString().startsWith(value);
}

function positive(value: unknown, limit = LIMIT): value is number {
  return typeof value === "number" && value > 0 && value <= limit;
}

function isTransaction(value: unknown): value is GuestTransaction {
  const row = value as GuestTransaction | null;
  return (
    typeof row === "object" &&
    row !== null &&
    Number.isInteger(row.id) &&
    typeof row.ticker === "string" &&
    TICKER.test(row.ticker) &&
    (row.type === "buy" || row.type === "sell") &&
    positive(row.quantity) &&
    positive(row.price) &&
    isDate(row.date)
  );
}

function isFixedIncome(value: unknown): value is FixedIncome {
  const row = value as FixedIncome | null;
  return (
    typeof row === "object" &&
    row !== null &&
    Number.isInteger(row.id) &&
    typeof row.name === "string" &&
    row.name.length > 0 &&
    row.name.length <= 80 &&
    positive(row.principal) &&
    positive(row.cdi_pct, 1000) &&
    isDate(row.start_date) &&
    (row.maturity === null || isDate(row.maturity)) &&
    typeof row.daily_liquidity === "boolean"
  );
}

/** Null unless every field is what this version saves. Server Actions receive it from anyone. */
export function asGuestWallet(value: unknown): GuestWallet | null {
  const wallet = value as GuestWallet | null;
  if (typeof wallet !== "object" || wallet === null || wallet.version !== 1) return null;
  const { transactions, fixedIncome } = wallet;
  if (!Array.isArray(transactions) || !Array.isArray(fixedIncome)) return null;
  if (transactions.length + fixedIncome.length > MAX_GUEST_ROWS) return null;
  if (!transactions.every(isTransaction) || !fixedIncome.every(isFixedIncome)) return null;
  return { version: 1, transactions, fixedIncome };
}

export function parseGuestWallet(raw: string | null): GuestWallet {
  if (!raw) return emptyWallet();
  try {
    return asGuestWallet(JSON.parse(raw)) ?? emptyWallet();
  } catch {
    return emptyWallet();
  }
}

/** Null when the result could not be read back, such as a full wallet. Saving it would erase everything. */
export function changeGuestWallet(
  raw: string | null,
  change: (current: GuestWallet) => GuestWallet,
): GuestWallet | null {
  return asGuestWallet(change(parseGuestWallet(raw)));
}

export function nextId(rows: { id: number }[]): number {
  return rows.reduce((highest, row) => Math.max(highest, row.id), 0) + 1;
}

export function transactionProblem(
  input: Omit<GuestTransaction, "id" | "date"> & { date: string | null },
  asset: GuestAsset | undefined,
  today: string,
): string | null {
  if (!asset) return "Ativo não encontrado.";
  if (!asset.holdable) return "Este ativo não pode entrar na carteira.";
  if (!positive(roundTo(input.quantity, 6))) {
    return "Informe uma quantidade maior que zero e menor que 100 bilhões.";
  }
  if (!positive(roundTo(input.price, 6))) {
    return "Informe um preço maior que zero e menor que 100 bilhões.";
  }
  if (!isDate(input.date) || input.date > today) return "Informe uma data que não esteja no futuro.";
  return null;
}

/** Rows of one asset only. Purchases come before sales on the same day, as in the database. */
export function negativeProblem(
  rows: GuestTransaction[],
  splits: { date: string; ratio: number }[],
): string | null {
  const ordered = [...rows].sort((a, b) =>
    a.date !== b.date ? (a.date < b.date ? -1 : 1) : a.type !== b.type ? (a.type === "buy" ? -1 : 1) : a.id - b.id,
  );
  let running = 0;
  for (const row of ordered) {
    const factor = splits
      .filter((split) => split.date > row.date)
      .reduce((total, split) => total * split.ratio, 1);
    running += (row.type === "buy" ? 1 : -1) * row.quantity * factor;
    if (running < NEGATIVE) {
      return `Esta operação deixaria a posição negativa em ${formatDate(row.date)}. Confira as datas e as quantidades.`;
    }
  }
  return null;
}

export function fixedIncomeProblem(
  input: Omit<FixedIncome, "id" | "start_date"> & { start_date: string | null },
  firstCdi: string | null,
  today: string,
): string | null {
  const name = input.name.trim();
  if (!name || name.length > 80) return "Informe um nome de até 80 caracteres.";
  if (!positive(roundTo(input.principal, 2))) {
    return "Informe um valor maior que zero e menor que 100 bilhões.";
  }
  if (!positive(roundTo(input.cdi_pct, 4), 1000)) return "Informe um percentual do CDI entre 0 e 1000.";
  if (!isDate(input.start_date) || input.start_date > today) {
    return "Informe uma data de início que não esteja no futuro.";
  }
  if (firstCdi && input.start_date < firstCdi) return `Só há CDI a partir de ${formatDate(firstCdi)}.`;
  if (input.maturity !== null && (!isDate(input.maturity) || input.maturity <= input.start_date)) {
    return "O vencimento precisa ser depois do início.";
  }
  return null;
}

/** Joins each row with its asset. Assets that left the catalog are skipped. */
export function toTransactions(rows: GuestTransaction[], assets: Map<string, GuestAsset>): Transaction[] {
  return rows.flatMap(({ id, type, quantity, price, date, ticker }) => {
    const asset = assets.get(ticker);
    return asset ? [{ id, type, quantity, price, date, asset }] : [];
  });
}
