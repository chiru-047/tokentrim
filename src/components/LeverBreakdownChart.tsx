"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface LeverChartDatum {
  name: string;
  fullLabel: string;
  savings: number;
  color: string;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function LeverBreakdownChart({ data }: { data: LeverChartDatum[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" minWidth={0}>
      <BarChart
        data={data}
        margin={{ top: 10, right: 16, left: 8, bottom: 8 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#e4e4e7" />
        <XAxis
          dataKey="name"
          tick={{ fontSize: 12, fill: "#52525b" }}
          axisLine={{ stroke: "#d4d4d8" }}
        />
        <YAxis
          tickFormatter={(v: number) => `$${v}`}
          tick={{ fontSize: 12, fill: "#52525b" }}
          axisLine={{ stroke: "#d4d4d8" }}
        />
        <Tooltip
          formatter={(value) => [
            formatUsd(Number(value ?? 0)),
            "Monthly Savings",
          ]}
          labelFormatter={(label) => {
            const found = data.find((d) => d.name === label);
            return found ? found.fullLabel : String(label);
          }}
        />
        <Bar dataKey="savings" radius={[6, 6, 0, 0]}>
          {data.map((entry) => (
            <Cell key={entry.name} fill={entry.color} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
