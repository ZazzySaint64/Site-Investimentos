import Link from "next/link";
import { DataDate } from "@/components/DataFreshness";
import { Term } from "@/components/Term";
import { getHoldableAssets } from "@/lib/data";
import { todayInBrazil } from "@/lib/phrases";
import { hasLaterSplit } from "@/lib/portfolio";
import { getVisitor } from "@/lib/supabase/server";
import { getFixedIncome, getTransactions } from "@/lib/wallet";
import {
  addFixedIncomeAction,
  addTransactionAction,
  deleteFixedIncomeAction,
  deleteTransactionAction,
} from "./actions";
import { FixedIncomeForm } from "./FixedIncomeForm";
import { GuestLaunch } from "./GuestLaunch";
import { LaunchLists } from "./LaunchLists";
import { TransactionForm } from "./TransactionForm";

// The page reads the session cookie, so it cannot be prerendered.
export const instant = false;

export const metadata = { title: "Lançar | Site Investimentos" };

function Screen({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto max-w-2xl space-y-8 px-4 py-8">
      <header className="space-y-2">
        <h1>Lançar</h1>
        <p className="text-sm text-text-soft">
          A quantidade e o preço são os da data da operação. Desdobramentos posteriores são
          corrigidos automaticamente.
        </p>
        <nav aria-label="Ações da carteira" className="flex gap-4 text-sm">
          <Link href="/carteira" className="text-accent underline-offset-2 hover:underline">
            Ver minha carteira
          </Link>
          <Link href="/carteira/importar" className="text-accent underline-offset-2 hover:underline">
            Importar da B3
          </Link>
        </nav>
      </header>
      {children}
      <DataDate />
    </main>
  );
}

export default async function LancarPage() {
  if ((await getVisitor()) === "guest") {
    const assets = await getHoldableAssets();
    return (
      <Screen>
        <GuestLaunch assets={assets} today={todayInBrazil()} />
      </Screen>
    );
  }
  const [assets, transactions, fixedIncome] = await Promise.all([
    getHoldableAssets(),
    getTransactions(),
    getFixedIncome(),
  ]);
  const today = todayInBrazil();
  return (
    <Screen>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Compra e venda</h2>
        <TransactionForm assets={assets} today={today} action={addTransactionAction} />
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">
          <Term name="renda_fixa">Renda fixa</Term>
        </h2>
        <p className="text-xs text-muted">
          O rendimento segue o <Term name="cdi">CDI</Term>. Veja também{" "}
          <Term name="liquidez_diaria">liquidez diária</Term>.
        </p>
        <FixedIncomeForm today={today} action={addFixedIncomeAction} />
      </section>

      <LaunchLists
        launches={transactions.map((transaction) => ({
          id: transaction.id,
          type: transaction.type,
          quantity: transaction.quantity,
          price: transaction.price,
          date: transaction.date,
          name: transaction.asset.name,
          splitLater: hasLaterSplit(transaction),
        }))}
        fixedIncome={fixedIncome}
        deleteLaunch={deleteTransactionAction}
        deleteFixedIncome={deleteFixedIncomeAction}
      />
    </Screen>
  );
}
