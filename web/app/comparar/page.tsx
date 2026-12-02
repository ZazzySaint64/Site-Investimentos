import Link from "next/link";
import { DataDate } from "@/components/DataFreshness";
import { Fact } from "@/components/Fact";
import { Term } from "@/components/Term";
import { findAssets } from "@/lib/check";
import {
  CDI_STYLE,
  commonGrowth,
  historiesDiffer,
  historySince,
  LINE_STYLES,
  type CommonGrowth,
} from "@/lib/compare";
import {
  getAssets,
  getCdiHistory,
  getDividends,
  getFiiReports,
  getPrices,
  type AssetRow,
} from "@/lib/data";
import { whatCanGoWrong, whatItIs } from "@/lib/describe";
import { dividendPhrase, dividendYield, fundKind } from "@/lib/fii";
import {
  COUPON_PHRASE,
  drawdownPhrase,
  formatDate,
  formatMoney,
  formatMonthYear,
  formatPercent,
  formatSignedPercent,
  paysCoupons,
  returnPhrase,
  volatilityPhrase,
} from "@/lib/phrases";

import { GrowthChart } from "./GrowthChart";

// The answer depends on what was typed and on the database.
export const instant = false;

export const metadata = { title: "Comparar investimentos | Site Investimentos" };

const SLOTS = [
  { key: "a", label: "Primeiro" },
  { key: "b", label: "Segundo" },
  { key: "c", label: "Terceiro (opcional)" },
] as const;

type Key = (typeof SLOTS)[number]["key"];
type Props = { searchParams: Promise<Partial<Record<Key, string | string[]>>> };

function only(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

async function load(asset: AssetRow) {
  const hasIncome = asset.class === "acao_br" || asset.class === "fii";
  const [prices, dividends, fund] = await Promise.all([
    getPrices(asset.ticker),
    hasIncome ? getDividends(asset.ticker) : [],
    asset.class === "fii" ? getFiiReports(asset.ticker) : null,
  ]);
  const month = fund?.months.at(-1);
  return {
    asset,
    prices,
    hasIncome,
    coupons: paysCoupons(asset.ticker),
    kind: month ? fundKind(month) : null,
    income: hasIncome ? dividendYield(dividends, asset.prices[0] ?? null) : null,
    since: historySince(prices),
  };
}

type Loaded = Awaited<ReturnType<typeof load>>;

function Column({ item }: { item: Loaded }) {
  const { asset, kind, coupons, hasIncome, income, since } = item;
  const stats = asset.asset_stats;
  const what = whatItIs(asset, kind);
  const risk = whatCanGoWrong(asset);
  const latest = asset.prices[0];
  const isIndex = asset.class === "indice";
  return (
    <article className="min-w-0 space-y-5 rounded-lg border border-border bg-surface p-5">
      <header className="space-y-1">
        <h2 className="text-2xl break-words">{asset.name}</h2>
        <p className="text-sm text-muted">
          {asset.class === "tesouro" ? "Tesouro Direto" : asset.ticker}
        </p>
        <p className="text-sm text-text-soft">
          {since ? `Histórico desde ${formatMonthYear(since)}.` : "Ainda não há preços guardados."}
        </p>
      </header>
      <section className="space-y-1">
        <h3 className="font-semibold">O que é?</h3>
        <p className="text-sm">
          {what.text} <Term name={what.term}>Entenda o termo</Term>.
        </p>
      </section>
      <section className="space-y-1">
        <h3 className="font-semibold">O que pode dar errado?</h3>
        <p className="text-sm">
          {risk.text} <Term name={risk.term}>Entenda o termo</Term>.
        </p>
      </section>
      {!isIndex && (
        <section className="space-y-4">
          <h3 className="font-semibold">Como foi até aqui?</h3>
          <Fact
            term="queda"
            label="Maior queda no período"
            value={formatSignedPercent(stats?.max_drawdown ?? null)}
            phrase={drawdownPhrase(stats?.max_drawdown ?? null)}
          />
          <Fact
            term="volatilidade"
            label="Oscilação"
            value={formatPercent(stats?.volatility ?? null)}
            phrase={volatilityPhrase(stats?.volatility ?? null)}
          />
          <Fact
            term="retorno"
            label="Retorno ao ano"
            value={coupons ? "—" : formatSignedPercent(stats?.return_annual ?? null)}
            phrase={
              coupons
                ? COUPON_PHRASE
                : returnPhrase(stats?.return_annual ?? null, asset.class !== "tesouro")
            }
          />
          {hasIncome && (
            <Fact
              term="dividend_yield"
              label={asset.class === "fii" ? "Rendimentos em 12 meses" : "Proventos em 12 meses"}
              value={formatPercent(income?.value ?? null)}
              phrase={dividendPhrase(income, asset.class === "fii" ? "cota" : "ação")}
            />
          )}
        </section>
      )}
      <footer className="space-y-2 text-sm text-text-soft">
        <p>
          {latest && `Preço de ${formatDate(latest.date)}. `}
          Fonte:{" "}
          {asset.class === "tesouro"
            ? "Tesouro Transparente"
            : "Yahoo Finance, a partir dos dados da B3"}
          .
        </p>
        <Link
          href={`/dados/${encodeURIComponent(asset.ticker)}`}
          className="inline-block font-semibold text-accent underline-offset-2 hover:underline"
        >
          Ver todos os números
        </Link>
      </footer>
    </article>
  );
}

function Swatch({ stroke, dash }: { stroke: string; dash?: string }) {
  return (
    <svg viewBox="0 0 32 4" aria-hidden="true" className="h-1 w-8 shrink-0">
      <line x1="0" y1="2" x2="32" y2="2" stroke={stroke} strokeWidth="3" strokeDasharray={dash} />
    </svg>
  );
}

function Growth({ items, growth }: { items: Loaded[]; growth: CommonGrowth | null }) {
  const counted = items.filter((item) => !item.coupons);
  const left = items.filter((item) => item.coupons);
  const withIncome = counted.some((item) => item.asset.class !== "tesouro");
  return (
    <section
      aria-labelledby="mesmo-periodo"
      className="space-y-4 rounded-lg border border-border bg-surface p-5 sm:p-6"
    >
      <h2 id="mesmo-periodo" className="text-2xl">
        R$ 1.000 no mesmo período
      </h2>
      {growth ? (
        <>
          <p className="text-sm text-text-soft">
            De {formatDate(growth.since)} a {formatDate(growth.until)}
            {withIncome && ", contando proventos"}.
          </p>
          <GrowthChart points={growth.points} labels={counted.map((item) => item.asset.name)} />
          <ul
            aria-label="Legenda do gráfico e valor final"
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            {counted.map((item, index) => (
              <li key={item.asset.ticker}>
                <Swatch {...LINE_STYLES[index]} />
                <p className="text-sm text-muted">{item.asset.name}</p>
                <p className="text-2xl font-semibold tabular-nums">{formatMoney(growth.final[index])}</p>
              </li>
            ))}
            {growth.finalCdi !== null && (
              <li>
                <Swatch {...CDI_STYLE} />
                <p className="text-sm text-muted">
                  100% do <Term name="cdi">CDI</Term>
                </p>
                <p className="text-2xl font-semibold tabular-nums">{formatMoney(growth.finalCdi)}</p>
              </li>
            )}
          </ul>
          <p className="text-sm text-text-soft">
            É quanto R$ 1.000 no primeiro dia do período valeriam no último, pela variação de cada um.
            {counted.some((item) => item.asset.class === "indice") &&
              " O índice serve de comparação: não pode ser comprado diretamente."}
          </p>
        </>
      ) : (
        counted.length > 0 && (
          <p className="text-text-soft">
            {counted.length > 1
              ? "Estes ativos têm menos de um ano de histórico em comum, então a comparação não é feita."
              : "Este ativo tem menos de um ano de histórico, então a conta não é feita."}
          </p>
        )
      )}
      {left.map((item) => (
        <p key={item.asset.ticker} className="text-sm text-text-soft">
          {item.asset.name} paga juros no caminho e fica fora desta conta, porque os dados públicos de
          preço não os incluem.
        </p>
      ))}
      {growth && (
        <p className="text-sm text-muted">
          Conta feita com os preços do passado, sem impostos e custos. Não indica o que vai acontecer
          daqui para frente.
        </p>
      )}
    </section>
  );
}

async function Comparison({ assets }: { assets: AssetRow[] }) {
  const [items, cdi] = await Promise.all([Promise.all(assets.map(load)), getCdiHistory()]);
  const kinds = new Set(items.map((item) => item.kind?.kind));
  const growth = commonGrowth(
    items.filter((item) => !item.coupons).map((item) => item.prices),
    cdi,
  );
  // An index shows none of the figures the note is about.
  const differ = historiesDiffer(
    items.filter((item) => item.asset.class !== "indice").map((item) => item.since),
  );
  const notes = [
    ...(new Set(assets.map((asset) => asset.class)).size > 1
      ? ["São tipos diferentes de investimento, com riscos diferentes."]
      : []),
    ...(kinds.has("tijolo") && kinds.has("papel")
      ? ["Fundos de tijolo e de papel não se comparam pelos mesmos indicadores."]
      : []),
    ...(differ
      ? [
          "Retorno, oscilação e maior queda usam o histórico de cada ativo, que começa em datas diferentes." +
            (growth ? " Para o mesmo período, veja R$ 1.000 no mesmo período." : ""),
        ]
      : []),
    "O site mostra fatos passados e não diz qual é melhor.",
  ];
  return (
    <div className="space-y-6">
      <ul className="space-y-1 rounded-lg border border-border bg-surface p-4 text-sm">
        {notes.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
      <div className={`grid gap-5 md:grid-cols-2 ${items.length > 2 ? "lg:grid-cols-3" : ""}`}>
        {items.map((item) => (
          <Column key={item.asset.ticker} item={item} />
        ))}
      </div>
      <Growth items={items} growth={growth} />
    </div>
  );
}

export default async function ComparePage({ searchParams }: Props) {
  const [params, assets] = await Promise.all([searchParams, getAssets()]);
  const slots = SLOTS.map(({ key, label }) => {
    const typed = only(params[key]);
    return { key, label, typed, ...findAssets(assets, typed) };
  });
  const found = slots.flatMap((slot) => (slot.exact ? [slot.exact] : []));
  const chosen = found.filter((asset, index) => found.indexOf(asset) === index);
  const repeated = chosen.length < found.length;
  const unresolved = slots.some((slot) => slot.typed && !slot.exact);

  function withChoice(key: Key, ticker: string): string {
    const query = new URLSearchParams();
    for (const slot of slots) {
      const value = slot.key === key ? ticker : slot.typed;
      if (value) query.set(slot.key, value);
    }
    return `/comparar?${query}`;
  }

  return (
    <main className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-8">
      <header className="space-y-3">
        <h1>Comparar investimentos</h1>
        <p className="max-w-2xl text-text-soft">
          Coloque dois ou três ativos lado a lado e veja o que cada um é, o que pode dar errado e como
          foi até aqui.
        </p>
        <DataDate />
      </header>

      <form action="/comparar" role="search" className="grid gap-3 sm:grid-cols-3">
        {slots.map((slot) => (
          <label key={slot.key} className="block space-y-1 text-sm">
            <span className="text-text-soft">{slot.label}</span>
            <input
              name={slot.key}
              list="ativos-comparar"
              autoComplete="off"
              defaultValue={slot.exact?.class === "tesouro" ? slot.exact.name : slot.typed}
              className="w-full rounded-md border border-border bg-surface px-3 py-2"
            />
          </label>
        ))}
        <datalist id="ativos-comparar">
          {assets.map((asset) => (
            <option key={asset.ticker} value={asset.class === "tesouro" ? asset.name : asset.ticker}>
              {asset.name}
            </option>
          ))}
        </datalist>
        <button
          type="submit"
          className="rounded-full bg-accent px-4 py-2 text-sm font-medium text-bg sm:justify-self-start"
        >
          Comparar
        </button>
      </form>

      {slots.map((slot) =>
        slot.matches.length > 0 ? (
          <section key={slot.key} aria-labelledby={`qual-${slot.key}`} className="space-y-2">
            <h2 id={`qual-${slot.key}`} className="text-sm font-medium text-muted">
              Qual destes?
            </h2>
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {slot.matches.map((asset) => (
                <li key={asset.ticker}>
                  <Link
                    href={withChoice(slot.key, asset.ticker)}
                    className="flex justify-between gap-4 p-4 hover:bg-paper"
                  >
                    <span>{asset.name}</span>
                    {asset.class !== "tesouro" && (
                      <span className="tabular-nums text-muted">{asset.ticker}</span>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ) : slot.typed && !slot.exact ? (
          <p key={slot.key} role="status" className="rounded-lg border border-border bg-surface p-4 [overflow-wrap:anywhere]">
            Não encontramos “{slot.typed}” entre os ativos acompanhados pelo site.
          </p>
        ) : null,
      )}
      {repeated && (
        <p role="status" className="rounded-lg border border-border bg-surface p-4">
          Escolha ativos diferentes.
        </p>
      )}
      {chosen.length === 1 && !repeated && !unresolved && (
        <p role="status" className="rounded-lg border border-border bg-surface p-4">
          Escolha o segundo ativo para comparar.
        </p>
      )}

      {chosen.length > 1 && <Comparison assets={chosen} />}
    </main>
  );
}
