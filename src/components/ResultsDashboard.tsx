"use client";

import { useSyncExternalStore } from "react";
import {
  ArrowRight,
  BarChart3,
  Printer,
  RotateCcw,
  TrendingDown,
} from "lucide-react";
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
import type { CostAnalysisResult, QualityTier } from "@/lib/cost-engine";
import { classifySavingsTier } from "@/lib/results/tiers";
import type { WorkloadFormLine } from "@/lib/workloads/presets";
import { LeadCaptureForm } from "./LeadCaptureForm";

interface ResultsDashboardProps {
  result: CostAnalysisResult;
  lines: WorkloadFormLine[];
  onRecalculate: () => void;
}

const emptySubscribe = () => () => {};
function useIsClient(): boolean {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function tierBadgeClass(tier: QualityTier): string {
  if (tier === "frontier") {
    return "bg-indigo-100 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200";
  }
  if (tier === "mid") {
    return "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200";
  }
  return "bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200";
}

export function ResultsDashboard({
  result,
  lines,
  onRecalculate,
}: ResultsDashboardProps) {
  const isClient = useIsClient();
  const { headline, leverSavings } = result;
  const tierInfo = classifySavingsTier(headline.totalMonthlySavings);

  const leverData = [
    {
      name: "1. Downgrade",
      fullLabel: "Model Downgrade",
      savings: leverSavings.modelDowngrade,
      color: "#059669",
    },
    {
      name: "2. Caching",
      fullLabel: "Prompt Caching",
      savings: leverSavings.promptCaching,
      color: "#0d9488",
    },
    {
      name: "3. Batch",
      fullLabel: "Batch Pricing",
      savings: leverSavings.batchPricing,
      color: "#0284c7",
    },
    {
      name: "4. Routing",
      fullLabel: "Smart Routing (25%)",
      savings: leverSavings.smartRouting,
      color: "#4f46e5",
    },
    {
      name: "5. Meterline",
      fullLabel: "Meterline Committed (20%)",
      savings: leverSavings.committedCapacity,
      color: "#7c3aed",
    },
  ];

  return (
    <section
      id="results-dashboard"
      aria-labelledby="results-heading"
      className="space-y-8"
    >
      {/* Header & Utility Actions */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <TrendingDown
            className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <h2
              id="results-heading"
              className="text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              Optimization Results Dashboard
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              100% deterministic TypeScript calculations across{" "}
              {result.lines.length}{" "}
              {result.lines.length === 1 ? "workload" : "workloads"}.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={onRecalculate}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit workloads</span>
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Print / Export summary</span>
          </button>
        </div>
      </div>

      {/* Headline KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Current Monthly Spend
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
            {formatUsd(headline.currentMonthlySpend)}
          </p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Unoptimized list rate baseline
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs dark:border-emerald-900/60 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            Optimized Monthly Spend
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatUsd(headline.optimizedMonthlySpend)}
          </p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Saves {formatUsd(headline.totalMonthlySavings)}/mo (
            {headline.savingsPercent}%)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-300 bg-emerald-600 p-5 text-white shadow-xs dark:border-emerald-700 dark:bg-emerald-700">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-100">
            Projected Annual Savings
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums">
            {formatUsd(headline.annualSavings)}
          </p>
          <p className="mt-1 text-xs text-emerald-100">
            12-month impact across all 5 sequential levers
          </p>
        </div>
      </div>

      {/* Sequential Lever Contribution Chart */}
      <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BarChart3
              className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <h3 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Monthly Savings by Sequential Lever
            </h3>
          </div>
          <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            Total: {formatUsd(headline.totalMonthlySavings)}/mo
          </span>
        </div>

        <p className="mt-1.5 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
          Levers run strictly in sequence (1. Model Downgrade &rarr; 2. Prompt
          Caching on recommended model &rarr; 3. Batch Pricing on remaining
          non-cached spend &rarr; 4. Smart Routing on 25% of non-batch requests
          &rarr; 5. Meterline 20% Committed Capacity) so discounts never
          double-count.
        </p>

        <div className="mt-5 h-64 w-full min-w-0">
          {isClient ? (
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={leverData}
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
                    const found = leverData.find((d) => d.name === label);
                    return found ? found.fullLabel : String(label);
                  }}
                />
                <Bar dataKey="savings" radius={[6, 6, 0, 0]}>
                  {leverData.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-zinc-200 text-xs text-zinc-500">
              Loading savings chart...
            </div>
          )}
        </div>

        {/* Accessible breakdown summary & screen-reader table */}
        <div className="mt-4 grid gap-2 sm:grid-cols-5">
          {leverData.map((item) => (
            <div
              key={item.name}
              className="rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-950"
            >
              <p className="text-[11px] font-medium text-zinc-600 dark:text-zinc-400">
                {item.fullLabel}
              </p>
              <p className="mt-0.5 font-mono text-sm font-semibold text-zinc-950 tabular-nums dark:text-zinc-50">
                {formatUsd(item.savings)}
              </p>
            </div>
          ))}
        </div>

        <table className="sr-only">
          <caption>Sequential monthly savings by optimization lever</caption>
          <thead>
            <tr>
              <th>Optimization Lever</th>
              <th>Monthly Savings (USD)</th>
            </tr>
          </thead>
          <tbody>
            {leverData.map((item) => (
              <tr key={item.name}>
                <td>{item.fullLabel}</td>
                <td>{formatUsd(item.savings)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Per-Line Breakdown & Top 3 Model Options */}
      <div className="space-y-5">
        <h3 className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
          Per-Workload Breakdown &amp; Top 3 Alternatives
        </h3>

        {result.lines.map((line) => (
          <article
            key={line.id}
            className="space-y-4 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h4 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                    {line.name}
                  </h4>
                  <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                    {line.taskType}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="font-mono text-zinc-700 tabular-nums dark:text-zinc-300">
                    {line.currentModel.displayName} (
                    {formatUsd(line.currentMonthlySpend)})
                  </span>
                  <ArrowRight
                    className="h-4 w-4 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <span className="font-mono font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
                    {line.recommendedModel.displayName} (
                    {formatUsd(line.optimizedMonthlySpend)})
                  </span>
                </div>
              </div>

              <div className="shrink-0 rounded-xl bg-emerald-50 px-3.5 py-2 text-right dark:bg-emerald-950/60">
                <p className="text-[11px] font-medium uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                  Monthly Savings
                </p>
                <p className="font-mono text-lg font-semibold text-emerald-700 tabular-nums dark:text-emerald-300">
                  {formatUsd(line.totalMonthlySavings)} ({line.savingsPercent}%)
                </p>
              </div>
            </div>

            <p className="text-sm leading-6 text-zinc-700 dark:text-zinc-300">
              {line.reason}
            </p>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-zinc-200 text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
                    <th className="py-2 pr-4 font-medium">
                      Top 3 Alternative Models
                    </th>
                    <th className="py-2 pr-4 font-medium">Monthly Price</th>
                    <th className="py-2 pr-4 font-medium">Quality Tier</th>
                    <th className="py-2 font-medium">Trade-off</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {line.alternatives.map((alt) => (
                    <tr key={alt.modelId}>
                      <td className="py-2.5 pr-4 font-medium text-zinc-900 dark:text-zinc-100">
                        {alt.displayName}{" "}
                        <span className="font-normal text-zinc-500">
                          ({alt.provider})
                        </span>
                      </td>
                      <td className="py-2.5 pr-4 font-mono font-semibold text-zinc-900 tabular-nums dark:text-zinc-100">
                        {formatUsd(alt.monthlyPrice)}/mo
                      </td>
                      <td className="py-2.5 pr-4">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${tierBadgeClass(
                            alt.qualityTier,
                          )}`}
                        >
                          {alt.qualityTier}
                        </span>
                      </td>
                      <td className="py-2.5 text-zinc-600 dark:text-zinc-400">
                        {alt.tradeOff}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </article>
        ))}
      </div>

      {/* Lead Capture / Conditional CTA strictly below results */}
      <LeadCaptureForm tierInfo={tierInfo} lines={lines} />
    </section>
  );
}
