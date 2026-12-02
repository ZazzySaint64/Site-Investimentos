"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GuestNotice } from "@/components/GuestNotice";
import {
  AllocationList,
  IncomeSection,
  PortfolioSummary,
  PositionsTable,
} from "@/components/PortfolioPanel";
import { STORAGE_REFUSED, useGuestWallet } from "@/components/useGuestWallet";
import type { GuestWallet as Wallet } from "@/lib/guest-wallet";
import { guestPanel } from "./guest-actions";

type Panel = Awaited<ReturnType<typeof guestPanel>>;

const LINK = "text-sm text-accent underline-offset-2 hover:underline";
const BUTTON = "rounded-full border border-border px-4 py-2 text-sm";

/** The wallet of a person without an account. `dataDate` comes from the server. */
export function GuestWallet({ dataDate }: { dataDate: React.ReactNode }) {
  const { wallet, clear } = useGuestWallet();
  const [attempt, setAttempt] = useState(0);
  const [done, setDone] = useState<{ wallet: Wallet; attempt: number; panel: Panel } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const empty = wallet !== null && wallet.transactions.length + wallet.fixedIncome.length === 0;

  useEffect(() => {
    if (!wallet || empty) return;
    let current = true;
    guestPanel(wallet)
      .catch(() => null)
      .then((panel) => current && setDone({ wallet, attempt, panel }));
    return () => {
      current = false;
    };
  }, [wallet, empty, attempt]);

  const ready = done && done.wallet === wallet && done.attempt === attempt ? done : null;

  function clearAll() {
    if (!window.confirm("Apagar todos os lançamentos deste navegador? Não dá para desfazer.")) return;
    setProblem(clear() ? null : STORAGE_REFUSED);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-8">
      <header className="space-y-3">
        <h1>Minha carteira</h1>
        <nav aria-label="Ações da carteira" className="flex flex-wrap gap-4">
          <Link href="/carteira/lancar" className={LINK}>
            Lançar
          </Link>
          <Link href="/carteira/importar" className={LINK}>
            Importar da B3
          </Link>
          <Link href="/entrar" className={LINK}>
            Entrar na conta
          </Link>
        </nav>
        {dataDate}
      </header>

      <div className="space-y-3">
        <GuestNotice />
        {wallet && !empty && (
          <div className="flex flex-wrap gap-3">
            <Link
              href="/entrar?criar=1"
              className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg"
            >
              Salvar na minha conta
            </Link>
            <button type="button" onClick={clearAll} className={BUTTON}>
              Apagar tudo
            </button>
          </div>
        )}
        {problem && (
          <p role="alert" className="text-sm">
            {problem}
          </p>
        )}
      </div>

      {wallet === null ? (
        <p className="text-sm text-text-soft">Abrindo sua carteira…</p>
      ) : empty ? (
        <section className="space-y-3 rounded-lg border border-border bg-surface p-6">
          <p>Sua carteira está vazia.</p>
          <div className="flex flex-wrap gap-4">
            <Link href="/carteira/lancar" className={LINK}>
              Lançar a primeira compra
            </Link>
            <Link href="/carteira/importar" className={LINK}>
              Importar o extrato da B3
            </Link>
            <Link href="/demo/ana" className={LINK}>
              Ver carteira de exemplo
            </Link>
          </div>
        </section>
      ) : !ready ? (
        <p role="status" className="text-sm text-text-soft">
          Calculando…
        </p>
      ) : !ready.panel ? (
        <div role="alert" className="space-y-3">
          <p>Não foi possível calcular agora. Seus lançamentos continuam neste navegador.</p>
          <button type="button" onClick={() => setAttempt(attempt + 1)} className={BUTTON}>
            Tentar de novo
          </button>
        </div>
      ) : (
        <PanelContent panel={ready.panel} wallet={wallet} />
      )}
    </main>
  );
}

function PanelContent({ panel, wallet }: { panel: NonNullable<Panel>; wallet: Wallet }) {
  const { portfolio, income, missing } = panel;
  const launched = wallet.transactions.length > 0;
  return (
    <>
      {missing.length > 0 && (
        <p className="text-sm">
          ! {missing.join(", ")}: Ativo não encontrado. Ele fica fora das contas.{" "}
          <Link href="/carteira/lancar" className={LINK}>
            Ver e apagar lançamentos
          </Link>
        </p>
      )}
      <PortfolioSummary
        portfolio={portfolio}
        income={income}
        note="O resultado conta preço e vendas; a linha de proventos soma o que os ativos pagaram. Renda fixa aparece em valor bruto, sem imposto."
      />
      {launched && <IncomeSection income={income} hasFixedIncome={wallet.fixedIncome.length > 0} />}
      {portfolio.positions.length > 0 && (
        <>
          <AllocationList portfolio={portfolio} />
          <PositionsTable portfolio={portfolio} income={launched ? income : undefined} />
        </>
      )}
    </>
  );
}
