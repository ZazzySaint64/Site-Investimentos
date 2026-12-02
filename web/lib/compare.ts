// Puts two or three assets on the same period. Pure. It describes the past and never says which is better.

import { yearsBefore } from "./phrases.ts";

type Price = { date: string; adj_close: number };
type Rate = { date: string; value: number };

export type CommonGrowth = {
  since: string;
  until: string;
  points: { date: string; values: number[]; cdi: number | null }[];
  final: number[];
  finalCdi: number | null;
};

/** Checked for color blindness on white; the dash tells the lines apart without color. */
export const LINE_STYLES = [
  { stroke: "#0f8a60", dash: undefined },
  { stroke: "#c2571a", dash: "8 3" },
  { stroke: "#4a5fd0", dash: "2 3" },
] as const;
export const CDI_STYLE = { stroke: "var(--color-muted)", dash: "8 3 2 3" } as const;

const MAX_YEARS = 5;
const POINT_STEP = 5;
const START = 1000;
const DAY_MS = 86400000;

function limited(first: string, last: string): string {
  const limit = yearsBefore(last, MAX_YEARS);
  return first > limit ? first : limit;
}

/** R$ 1.000 in each asset from the first day all of them have a price. A day without price keeps the last one. */
export function commonGrowth(series: Price[][], cdi: Rate[]): CommonGrowth | null {
  if (!series.length || series.some((prices) => !prices.length)) return null;
  const until = series.map((prices) => prices[prices.length - 1].date).sort()[0];
  const start = limited(series.map((prices) => prices[0].date).sort().at(-1)!, until);
  if (start > yearsBefore(until, 1)) return null;

  const dates = [...new Set(series.flatMap((prices) => prices.map((point) => point.date)))]
    .filter((date) => date >= start && date <= until)
    .sort();
  const next = series.map(() => 0);
  const current = series.map(() => 0);
  let base: number[] | null = null;
  let day = 0;
  let balance = START;
  const points: CommonGrowth["points"] = [];
  dates.forEach((date, index) => {
    series.forEach((prices, i) => {
      while (next[i] < prices.length && prices[next[i]].date <= date) current[i] = prices[next[i]++].adj_close;
    });
    base ??= [...current];
    while (day < cdi.length && cdi[day].date <= date) {
      if (cdi[day].date > dates[0]) balance *= 1 + cdi[day].value / 100;
      day++;
    }
    if (index % POINT_STEP === 0 || index === dates.length - 1) {
      const from = base;
      points.push({
        date,
        values: current.map((price, i) => (START * price) / from[i]),
        cdi: cdi.length ? balance : null,
      });
    }
  });
  const last = points[points.length - 1];
  return { since: dates[0], until, points, final: last.values, finalCdi: last.cdi };
}

/** When the figures of one asset start: its first price, or five years before the last one. */
export function historySince(prices: Price[]): string | null {
  if (!prices.length) return null;
  const limit = limited(prices[0].date, prices[prices.length - 1].date);
  return prices.find((point) => point.date >= limit)!.date;
}

/** More than 31 days between the earliest and the latest start. */
export function historiesDiffer(since: (string | null)[]): boolean {
  const known = since.filter((date) => date !== null).sort();
  if (known.length < 2) return false;
  return Date.parse(known[known.length - 1]) - Date.parse(known[0]) > 31 * DAY_MS;
}
