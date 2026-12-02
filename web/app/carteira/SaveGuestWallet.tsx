"use client";

import { useState, useTransition } from "react";
import { readGuestWallet, useGuestWallet } from "@/components/useGuestWallet";
import { afterSaving, nextBatch, type GuestIds } from "@/lib/guest-save";
import { GUEST_KEY, type GuestWallet } from "@/lib/guest-wallet";
import { formatDate } from "@/lib/phrases";
import { saveGuestWalletAction, type GuestSave } from "./lancar/actions";

const PROBLEM = "Não foi possível salvar agora. Tente de novo.";
const BATCH = 25;

type Summary = { saved: number; repeated: number; refused: string[] };

function describe(batch: GuestWallet, kind: GuestSave["failed"][number]["kind"], id: number): string {
  if (kind === "fixedIncome") return batch.fixedIncome.find((row) => row.id === id)?.name ?? "Renda fixa";
  const row = batch.transactions.find((item) => item.id === id);
  return row
    ? `${row.type === "buy" ? "Compra" : "Venda"} de ${row.ticker} em ${formatDate(row.date)}`
    : "Lançamento";
}

/** Offers the launches of this browser to the account that just signed in. Nothing is saved without the click. */
export function SaveGuestWallet() {
  const { wallet, update, clear } = useGuestWallet();
  const [result, setResult] = useState<Summary | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const count = wallet ? wallet.transactions.length + wallet.fixedIncome.length : 0;
  if (!wallet || (count === 0 && !result && !problem)) return null;

  async function saveAll() {
    const skip: GuestIds = { transactions: [], fixedIncome: [] };
    const total: Summary = { saved: 0, repeated: 0, refused: [] };
    while (true) {
      const batch = nextBatch(readGuestWallet(), skip, BATCH);
      if (!batch.transactions.length && !batch.fixedIncome.length) return;
      const outcome = await saveGuestWalletAction(batch).catch(() => null);
      if (!outcome) {
        setProblem(PROBLEM);
        return;
      }
      for (const { kind, id, message } of outcome.failed) {
        if (kind === "transaction") skip.transactions.push(id);
        else skip.fixedIncome.push(id);
        total.refused.push(`${describe(batch, kind, id)}: ${message}`);
      }
      total.saved += outcome.saved;
      total.repeated += outcome.repeated;
      setResult({ ...total, refused: [...total.refused] });
      const refused = update((current) => afterSaving(current, batch, outcome.removed));
      if (refused) {
        setProblem(refused);
        return;
      }
    }
  }

  function save() {
    setProblem(null);
    setResult(null);
    // One tab at a time: a second click elsewhere waits and finds nothing left to save.
    startTransition(async () => {
      if (navigator.locks) await navigator.locks.request(GUEST_KEY, saveAll);
      else await saveAll();
    });
  }

  function discard() {
    if (!window.confirm("Apagar os lançamentos deste navegador sem salvar na conta? Não dá para desfazer.")) return;
    setResult(null);
    setProblem(clear());
  }

  return (
    <section
      aria-label="Lançamentos deste navegador"
      className="space-y-3 rounded-lg border border-accent/60 bg-surface p-4 text-sm"
    >
      {count > 0 && (
        <>
          <p>
            Você tem {count} {count === 1 ? "lançamento" : "lançamentos"} neste navegador, fora da sua
            conta.
          </p>
          {pending && <p role="status">Não feche nem recarregue esta página até terminar.</p>}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={save}
              disabled={pending}
              className="rounded-full bg-accent px-4 py-2 font-medium text-bg disabled:opacity-60"
            >
              {pending ? "Salvando…" : "Salvar na minha conta"}
            </button>
            <button
              type="button"
              onClick={discard}
              disabled={pending}
              className="rounded-full border border-border px-4 py-2 disabled:opacity-60"
            >
              Descartar
            </button>
          </div>
        </>
      )}
      {result && (
        <div role="status" className="space-y-1">
          <p>
            {result.saved} {result.saved === 1 ? "salvo" : "salvos"} na conta.
          </p>
          {result.repeated > 0 && (
            <p>
              {result.repeated === 1
                ? "1 já estava na conta e não entrou de novo."
                : `${result.repeated} já estavam na conta e não entraram de novo.`}
            </p>
          )}
          {result.refused.length > 0 && (
            <>
              <p>Não entraram e continuam neste navegador:</p>
              <ul className="list-disc pl-5">
                {result.refused.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      {problem && <p role="alert">{problem}</p>}
    </section>
  );
}
