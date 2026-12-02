// Reads the launch forms. Shared by the account and by the wallet of a person without an account.

import type { FixedIncomeInput, TransactionInput } from "./wallet";

/** On failure the typed values come back, because React clears the form when an action ends. */
export type FormState = { message: string; values: Record<string, string> } | null;
export type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

function text(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function typed(formData: FormData, names: string[]): Record<string, string> {
  return Object.fromEntries(names.map((name) => [name, text(formData, name)]));
}

export function readTransactionForm(formData: FormData): {
  values: Record<string, string>;
  input: TransactionInput;
} {
  const values = typed(formData, ["ticker", "type", "quantity", "price", "date"]);
  return {
    values,
    input: {
      ticker: values.ticker.trim().toUpperCase(),
      type: values.type === "sell" ? "sell" : "buy",
      quantity: Number(values.quantity),
      price: Number(values.price),
      date: values.date === "" ? null : values.date,
    },
  };
}

export function readFixedIncomeForm(formData: FormData): {
  values: Record<string, string>;
  input: FixedIncomeInput;
} {
  const values = typed(formData, ["name", "principal", "cdi_pct", "start_date", "maturity"]);
  const daily = formData.get("daily_liquidity") === "on";
  return {
    values: daily ? { ...values, daily_liquidity: "on" } : values,
    input: {
      name: values.name.trim(),
      principal: Number(values.principal),
      cdi_pct: Number(values.cdi_pct),
      start_date: values.start_date === "" ? null : values.start_date,
      maturity: values.maturity === "" ? null : values.maturity,
      daily_liquidity: daily,
    },
  };
}
