"use client";

import { useState, useTransition } from "react";
import { STORAGE_REFUSED, useGuestWallet } from "@/components/useGuestWallet";
import { afterSaving } from "@/lib/guest-save";
import { formatDate } from "@/lib/phrases";
import { saveGuestWalletAction, type GuestSave } from "./lancar/actions";

const PROBLEM = "Não foi possível salvar agora. Tente de novo.";

/** Offers the launches of this browser to the account that just signed in. Nothing is saved without the click. */
export function SaveGuestWallet() {
  const { wallet, update, clear } = useGuestWallet();
  const [result, setResult] = useState<(GuestSave & { refused: string[] }) | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const count = wallet ? wallet.transactions.length + wallet.fixedIncome.length : 0;
  if (!wallet || (count === 0 && !result && !problem)) return null;

  function save() {
    if (!wallet) return;
    setProblem(null);
    startTransition(async () => {
      const outcome = await saveGuestWalletAction(wallet).catch(() => null);
      if (!outcome) {
        setProblem(PROBLEM);
        return;
      }
      if (!update((current) => afterSaving(current, outcome.removed))) setProblem(STORAGE_REFUSED);
      setResult({
        ...outcome,
        refused: outcome.failed.map(({ kind, id, message }) => {
          const row = wallet.transactions.find((item) => item.id === id);
          const fixed = wallet.fixedIncome.find((item) => item.id === id);
          if (kind === "transaction" && row) {
            return `${row.type === "buy" ? "Compra" : "Venda"} de ${row.ticker} em ${formatDate(row.date)}: ${message}`;
          }
          return fixed ? `${fixed.name}: ${message}` : message;
        }),
      });
    });
  }

  function discard() {
    if (!window.confirm("Apagar os lançamentos deste navegador sem salvar na conta? Não dá para desfazer.")) return;
    setResult(null);
    setProblem(clear() ? null : STORAGE_REFUSED);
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
