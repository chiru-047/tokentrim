import { Suspense } from "react";
import Link from "next/link";
import { getReportsRepository } from "@/lib/db/reports-store";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

async function SharedReportContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const repo = getReportsRepository();
  const result = await repo.getReportBySlug(slug);

  if (!result.ok) {
    return (
      <div className="rounded-2xl border border-zinc-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Shareable Report Preview
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
          {result.code === "not_found"
            ? "Report not found"
            : "Report storage is not configured"}
        </h1>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          {result.message} Full public privacy-stripped report views and dynamic
          OG cards ship on Day 5.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
        >
          Back to TokenTrim Calculator
        </Link>
      </div>
    );
  }

  const report = result.data;
  return (
    <div className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-8 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Saved TokenTrim Snapshot &middot; {report.publicSlug}
        </p>
        <h1 className="mt-2 text-2xl font-semibold text-zinc-950 dark:text-zinc-50">
          Annual Projected Savings: {formatUsd(report.annualSavings)}
        </h1>
        <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
          Privacy-stripped public report (no lead or contact information exposed).
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Current monthly spend
          </p>
          <p className="mt-1 font-mono text-xl font-semibold tabular-nums">
            {formatUsd(report.currentMonthlySpend)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Optimized monthly spend
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatUsd(report.optimizedMonthlySpend)}
          </p>
        </div>
        <div className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Monthly savings
          </p>
          <p className="mt-1 font-mono text-xl font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatUsd(report.monthlySavings)}
          </p>
        </div>
      </div>

      <Link
        href="/"
        className="inline-flex items-center rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
      >
        Run your own calculation
      </Link>
    </div>
  );
}

export default function SharedReportPage({ params }: PageProps<"/r/[slug]">) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-4xl flex-col justify-center px-6 py-12">
      <Suspense
        fallback={
          <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
            Loading TokenTrim report...
          </div>
        }
      >
        <SharedReportContent params={params} />
      </Suspense>
    </main>
  );
}
