import assert from "node:assert/strict";
import { test } from "node:test";
import { commonGrowth, historiesDiffer, historySince } from "./compare.ts";

const dayAfter = (from: string, index: number) =>
  new Date(Date.parse(`${from}T00:00:00Z`) + index * 86400000).toISOString().slice(0, 10);

const days = (from: string, prices: number[]) =>
  prices.map((adj_close, index) => ({ date: dayAfter(from, index), close: adj_close, adj_close }));

const flat = (count: number, price = 10) => Array.from({ length: count }, () => price);

test("both start at the later first day, and a missing day uses the last price before it", () => {
  const long = days("2024-01-01", flat(500));
  const late = days("2024-01-11", Array.from({ length: 480 }, (_, i) => (i === 479 ? 20 : 10)));
  late.splice(100, 1);
  const growth = commonGrowth([long, late], [])!;
  assert.equal(growth.since, "2024-01-11");
  assert.equal(growth.until, late.at(-1)!.date);
  assert.deepEqual(growth.final, [1000, 2000]);
  assert.ok(growth.points.every((point) => point.values.every(Number.isFinite)));
});

test("a day without price keeps the value of the day before", () => {
  const steady = days("2024-01-01", flat(400));
  const holiday = days("2024-01-01", Array.from({ length: 400 }, (_, i) => (i < 200 ? 10 : 30)));
  holiday.splice(200, 1); // day 200 is when the price would change; without it the old price holds
  const growth = commonGrowth([steady, holiday], [])!;
  const at = growth.points.find((point) => point.date === dayAfter("2024-01-01", 200));
  assert.equal(at?.values[1], 1000);
});

test("the period ends at the earlier last day", () => {
  const growth = commonGrowth([days("2024-01-01", flat(500)), days("2024-01-01", flat(400))], [])!;
  assert.equal(growth.until, dayAfter("2024-01-01", 399));
});

test("the period has at most five years", () => {
  const growth = commonGrowth([days("2015-01-01", flat(3000)), days("2015-01-01", flat(3000))], [])!;
  assert.equal(growth.since, `${Number(growth.until.slice(0, 4)) - 5}${growth.until.slice(4)}`);
});

test("less than a year in common, or an asset without prices, means no comparison", () => {
  assert.equal(commonGrowth([days("2024-01-01", flat(500)), days("2025-01-01", flat(130))], []), null);
  assert.equal(commonGrowth([days("2024-01-01", flat(500)), []], []), null);
  assert.equal(commonGrowth([], []), null);
});

test("the CDI only counts days after the start, and the last point is the final value", () => {
  const prices = days("2024-01-01", flat(400));
  const cdi = [
    { date: "2024-01-01", value: 50 },
    { date: "2024-01-02", value: 1 },
    { date: "2024-01-03", value: 1 },
    { date: "2030-01-01", value: 50 },
  ];
  const growth = commonGrowth([prices, prices], cdi)!;
  assert.ok(Math.abs(growth.finalCdi! - 1000 * 1.01 * 1.01) < 1e-9);
  assert.deepEqual(growth.points.at(-1)!.values, growth.final);
  assert.equal(growth.points.at(-1)!.cdi, growth.finalCdi);
  assert.equal(growth.points[0].cdi, 1000);
  assert.equal(commonGrowth([prices, prices], [])!.finalCdi, null);
});

test("the history starts at the first price, with at most five years", () => {
  assert.equal(historySince([]), null);
  assert.equal(historySince(days("2024-01-01", flat(10))), "2024-01-01");
  assert.equal(historySince(days("2015-01-01", flat(3000)))!.slice(0, 4), "2018");
});

test("histories differ only when they start more than 31 days apart", () => {
  assert.equal(historiesDiffer(["2021-11-03", "2021-11-20"]), false);
  assert.equal(historiesDiffer(["2021-11-03", "2023-01-02"]), true);
  assert.equal(historiesDiffer(["2021-11-03", null]), false);
});
