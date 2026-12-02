"use client";

import { useEffect, useState } from "react";
import { GuestNotice } from "@/components/GuestNotice";
import { Term } from "@/components/Term";
import { STORAGE_REFUSED, useGuestWallet } from "@/components/useGuestWallet";
import { nextId } from "@/lib/guest-wallet";
import { readFixedIncomeForm, readTransactionForm, type FormState } from "@/lib/launch-form";
import { guestAddFixedIncome, guestAddTransaction, guestCanDelete, guestSplitLaunches } from "../guest-actions";
import { FixedIncomeForm } from "./FixedIncomeForm";
import { LaunchLists } from "./LaunchLists";
import { TransactionForm } from "./TransactionForm";

type Asset = { ticker: string; name: string };

/** The launch screen of a person without an account. The server checks the rules; the browser saves. */
export function GuestLaunch({ assets, today }: { assets: Asset[]; today: string }) {
  const { wallet, update } = useGuestWallet();
  const [splitLaunches, setSplitLaunches] = useState<number[]>([]);
  const names = new Map(assets.map((asset) => [asset.ticker, asset.name]));

  useEffect(() => {
    if (!wallet?.transactions.length) return;
    let current = true;
    guestSplitLaunches(wallet)
      .then((ids) => current && setSplitLaunches(ids))
      .catch(() => {}); // only the note about splits is missing
    return () => {
      current = false;
    };
  }, [wallet]);

  async function addTransaction(_state: FormState, formData: FormData): Promise<FormState> {
    const { values, input } = readTransactionForm(formData);
    const result = await guestAddTransaction(wallet, input);
    if (!result.ok) return { message: result.message, values };
    const saved = update((current) => ({
      ...current,
      transactions: [...current.transactions, { ...result.row, id: nextId(current.transactions) }],
    }));
    return saved ? null : { message: STORAGE_REFUSED, values };
  }

  async function addFixedIncome(_state: FormState, formData: FormData): Promise<FormState> {
    const { values, input } = readFixedIncomeForm(formData);
    const result = await guestAddFixedIncome(wallet, input);
    if (!result.ok) return { message: result.message, values };
    const saved = update((current) => ({
      ...current,
      fixedIncome: [...current.fixedIncome, { ...result.row, id: nextId(current.fixedIncome) }],
    }));
    return saved ? null : { message: STORAGE_REFUSED, values };
  }

  async function deleteLaunch(id: number): Promise<FormState> {
    const allowed = await guestCanDelete(wallet, id);
    if (!allowed.ok) return { message: allowed.message, values: {} };
    const saved = update((current) => ({
      ...current,
      transactions: current.transactions.filter((row) => row.id !== id),
    }));
    return saved ? null : { message: STORAGE_REFUSED, values: {} };
  }

  async function deleteFixedIncome(id: number): Promise<FormState> {
    const saved = update((current) => ({
      ...current,
      fixedIncome: current.fixedIncome.filter((row) => row.id !== id),
    }));
    return saved ? null : { message: STORAGE_REFUSED, values: {} };
  }

  return (
    <>
      <GuestNotice />
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Compra e venda</h2>
        <TransactionForm assets={assets} today={today} action={addTransaction} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          <Term name="renda_fixa">Renda fixa</Term>
        </h2>
        <p className="text-xs text-muted">
          O rendimento segue o <Term name="cdi">CDI</Term>. Veja também{" "}
          <Term name="liquidez_diaria">liquidez diária</Term>.
        </p>
        <FixedIncomeForm today={today} action={addFixedIncome} />
      </section>

      {wallet === null ? (
        <p className="text-sm text-text-soft">Abrindo sua carteira…</p>
      ) : (
        <LaunchLists
          launches={wallet.transactions.map((row) => ({
            ...row,
            name: names.get(row.ticker) ?? row.ticker,
            splitLater: splitLaunches.includes(row.id),
          }))}
          fixedIncome={wallet.fixedIncome}
          deleteLaunch={deleteLaunch}
          deleteFixedIncome={deleteFixedIncome}
        />
      )}
    </>
  );
}
