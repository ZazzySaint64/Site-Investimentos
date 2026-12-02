import { Term } from "@/components/Term";
import type { FixedIncome } from "@/lib/fixed-income";
import type { FormState } from "@/lib/launch-form";
import { formatDate, formatMoney, formatQuantity } from "@/lib/phrases";
import { DeleteButton } from "./DeleteButton";

export type Launch = {
  id: number;
  type: "buy" | "sell";
  quantity: number;
  price: number;
  date: string;
  name: string;
  splitLater: boolean;
};

type Delete = (id: number) => Promise<FormState>;

/** What was launched, with a delete button on each row. */
export function LaunchLists({
  launches,
  fixedIncome,
  deleteLaunch,
  deleteFixedIncome,
}: {
  launches: Launch[];
  fixedIncome: FixedIncome[];
  deleteLaunch: Delete;
  deleteFixedIncome: Delete;
}) {
  return (
    <>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Seus lançamentos</h2>
        {launches.length === 0 ? (
          <p className="text-sm text-text-soft">Nenhum lançamento ainda.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {launches.map((launch) => (
              <li key={launch.id} className="py-2">
                <span className="tabular-nums text-text-soft">{formatDate(launch.date)}</span>
                {" · "}
                {launch.type === "buy" ? "Compra" : "Venda"} de{" "}
                <span className="tabular-nums">{formatQuantity(launch.quantity)}</span> {launch.name} a{" "}
                <span className="tabular-nums">{formatMoney(launch.price)}</span>
                {launch.splitLater && (
                  <span className="block text-xs text-muted">
                    Depois houve <Term name="desdobramento">desdobramento ou grupamento</Term>. Por
                    isso, a quantidade e o preço médio da tabela são outros.
                  </span>
                )}
                <DeleteButton
                  action={deleteLaunch.bind(null, launch.id)}
                  description={`${launch.type === "buy" ? "compra" : "venda"} de ${launch.name} em ${formatDate(launch.date)}`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Suas rendas fixas</h2>
        {fixedIncome.length === 0 ? (
          <p className="text-sm text-text-soft">Nenhuma renda fixa ainda.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {fixedIncome.map((item) => (
              <li key={item.id} className="py-2">
                <span className="tabular-nums text-text-soft">{formatDate(item.start_date)}</span>
                {" · "}
                {item.name}: <span className="tabular-nums">{formatMoney(item.principal)}</span> a{" "}
                <span className="tabular-nums">{formatQuantity(item.cdi_pct)}%</span> do CDI
                {item.maturity && <>, vencimento em {formatDate(item.maturity)}</>}
                {item.daily_liquidity && <>, com liquidez diária</>}
                <DeleteButton
                  action={deleteFixedIncome.bind(null, item.id)}
                  description={`renda fixa ${item.name} de ${formatDate(item.start_date)}`}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
