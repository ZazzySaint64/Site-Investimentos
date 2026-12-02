"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CDI_STYLE, LINE_STYLES, type CommonGrowth } from "@/lib/compare";
import { formatDate, formatMoney, yearTicks } from "@/lib/phrases";

const AXIS_TICK = { fill: "var(--color-muted)", fontSize: 12 };

/** R$ 1.000 in each asset over the same days. Color and dash tell the lines apart; the legend is outside. */
export function GrowthChart({ points, labels }: { points: CommonGrowth["points"]; labels: string[] }) {
  const withCdi = points.some((point) => point.cdi !== null);
  const data = points.map(({ date, values, cdi }) => ({
    date,
    cdi,
    ...Object.fromEntries(values.map((value, index) => [`asset${index}`, value])),
  }));
  const ticks = yearTicks(points.map((point) => point.date));
  const names = withCdi ? [...labels, "CDI"] : labels;
  const listed = new Intl.ListFormat("pt-BR").format(names);
  return (
    <div className="h-72 w-full" role="img" aria-label={`Gráfico: R$ 1.000 em ${listed} no mesmo período.`}>
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 8 }}>
          <CartesianGrid stroke="var(--color-border)" vertical={false} />
          <XAxis
            dataKey="date"
            tick={AXIS_TICK}
            ticks={ticks.length ? ticks : undefined}
            tickFormatter={(date: string) =>
              ticks.length ? date.slice(0, 4) : `${date.slice(5, 7)}/${date.slice(0, 4)}`
            }
            minTickGap={ticks.length ? 8 : 48}
            stroke="var(--color-border)"
          />
          <YAxis
            tick={AXIS_TICK}
            width={64}
            domain={["auto", "auto"]}
            tickFormatter={(value: number) => value.toLocaleString("pt-BR")}
            stroke="var(--color-border)"
          />
          <Tooltip
            cursor={{ stroke: "var(--color-muted)" }}
            contentStyle={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: 8,
              color: "var(--color-text)",
            }}
            labelStyle={{ color: "var(--color-text-soft)" }}
            itemStyle={{ color: "var(--color-text)" }}
            labelFormatter={(date) => formatDate(String(date))}
            formatter={(value, name) => [formatMoney(Number(value)), name]}
          />
          {withCdi && (
            <Line
              type="monotone"
              dataKey="cdi"
              name="CDI"
              stroke={CDI_STYLE.stroke}
              strokeDasharray={CDI_STYLE.dash}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          )}
          {labels.map((label, index) => (
            <Line
              key={label}
              type="monotone"
              dataKey={`asset${index}`}
              name={label}
              stroke={LINE_STYLES[index].stroke}
              strokeDasharray={LINE_STYLES[index].dash}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, stroke: "var(--color-surface)", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
