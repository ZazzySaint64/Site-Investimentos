// Sentences about what an investment is and what can go wrong. Pure: facts, no advice.

import type { AssetRow } from "./data.ts";
import { KINDS, type fundKind } from "./fii.ts";
import type { GlossaryKey } from "./glossary.ts";
import { formatDate } from "./phrases.ts";

/** What the investment is, in one sentence, with the term to read next. */
export function whatItIs(
  asset: AssetRow,
  fii: ReturnType<typeof fundKind>,
): { term: GlossaryKey; text: string } {
  if (asset.class === "fii" && fii) {
    return {
      term: KINDS[fii.kind].term,
      text: `Fundo imobiliário. Pela carteira que informou à CVM, é um ${KINDS[fii.kind].label}: ${KINDS[fii.kind].risk.charAt(0).toLowerCase()}${KINDS[fii.kind].risk.slice(1)}`,
    };
  }
  if (asset.class === "fii") {
    return {
      term: "fii",
      text: "Fundo imobiliário, que investe em imóveis ou em títulos ligados a imóveis.",
    };
  }
  if (asset.class === "tesouro") {
    const until = asset.maturity ? `, que vence em ${formatDate(asset.maturity)}` : "";
    return { term: "tesouro", text: `Título da dívida do governo federal${until}.` };
  }
  if (asset.class === "indice") {
    return {
      term: "ibovespa",
      text: "Um índice, que serve de comparação. Não pode ser comprado diretamente.",
    };
  }
  return {
    term: "acao",
    text: `Uma parte da empresa ${asset.name}, negociada na bolsa. Quem tem a ação ganha se a empresa for bem e o preço subir, e perde no caso contrário.`,
  };
}

/** The main risk of this kind of investment. */
export function whatCanGoWrong(asset: AssetRow): { term: GlossaryKey; text: string } {
  if (asset.class === "indice") {
    return {
      term: "ibovespa",
      text: "É uma média de muitas ações: cai quando elas caem. Não pode ser comprado diretamente.",
    };
  }
  if (asset.class === "tesouro") {
    return asset.ticker.startsWith("TD-SELIC-")
      ? {
          term: "tesouro",
          text: "Acompanha a Selic, então o preço oscila pouco. O risco de não pagar é o do governo federal, e o título não tem garantia do FGC.",
        }
      : {
          term: "marcacao_mercado",
          text: "Quem fica até o vencimento recebe o combinado. Quem vende antes recebe o preço do dia, que pode ser menor que o pago, porque o preço reage aos juros. Não tem garantia do FGC.",
        };
  }
  if (asset.class === "fii") {
    return {
      term: "fgc",
      text: "A cota oscila todo dia, e para sair é preciso vender a outra pessoa na bolsa. O rendimento pode cair. Não tem garantia do FGC.",
    };
  }
  return {
    term: "fgc",
    text: "O preço depende do resultado da empresa e do humor do mercado, e pode cair muito por anos. Não tem garantia do FGC.",
  };
}
