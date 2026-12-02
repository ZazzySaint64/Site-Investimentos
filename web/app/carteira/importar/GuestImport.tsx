"use client";

import { GuestNotice } from "@/components/GuestNotice";
import { STORAGE_REFUSED, useGuestWallet } from "@/components/useGuestWallet";
import { nextId, type GuestTransaction } from "@/lib/guest-wallet";
import { guestImport } from "../guest-actions";
import type { ImportResult, ImportRow } from "../lancar/actions";
import { ImportForm } from "./ImportForm";

/** The import of a person without an account: the server checks, the browser saves. */
export function GuestImport({ holdable }: { holdable: [string, string][] }) {
  const { wallet, update } = useGuestWallet();
  if (wallet === null) return <p className="text-sm text-text-soft">Abrindo sua carteira…</p>;

  async function save(rows: ImportRow[]): Promise<ImportResult> {
    const { rows: accepted, ...result } = await guestImport(wallet, rows);
    if (!accepted.length) return result;
    const saved = update((current) => ({
      ...current,
      transactions: accepted.reduce<GuestTransaction[]>(
        (all, row) => [...all, { ...row, id: nextId(all) }],
        current.transactions,
      ),
    }));
    return saved ? result : { saved: 0, failed: rows.map(({ line }) => ({ line, message: STORAGE_REFUSED })) };
  }

  return (
    <>
      <GuestNotice />
      <ImportForm holdable={holdable} existing={wallet.transactions} save={save} />
    </>
  );
}
