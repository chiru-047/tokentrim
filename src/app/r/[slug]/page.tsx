import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  Calculator,
  Lock,
  PhoneCall,
  ShieldCheck,
} from "lucide-react";
import { getPublicAppUrl } from "@/lib/email/resend";
import {
  formatOgSummary,
  getPublicReportBySlug,
  type PublicReportView,
} from "@/lib/reports/public-report";
import { PublicReportActions } from "@/components/PublicReportActions";
import { PublicReportChartSection } from "@/components/PublicReportChartSection";

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const report = await getPublicReportBySlug(slug);

  if (!report) {
    notFound();
  }

  const appUrl = getPublicAppUrl();
  const reportUrl = `${appUrl}/r/${encodeURIComponent(report.slug)}`;
  const ogImageUrl = `${appUrl}/api/og/${encodeURIComponent(report.slug)}`;
  const summary = formatOgSummary(report);

  return {
    title: summary.title,
    description: summary.description,
    openGraph: {
      type: "website",
      url: reportUrl,
      title: summary.title,
      description: summary.description,
      images: [
        {
          url: ogImageUrl,
          width: 1200,
          height: 630,
          alt: `${summary.headlineSavingsText} — TokenTrim LLM Cost Audit`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: summary.title,
      description: summary.description,
      images: [ogImageUrl],
    },
  };
}

function PublicReportBody({ report }: { report: PublicReportView }) {
  const appUrl = getPublicAppUrl();
  const shareUrl = `${appUrl}/r/${encodeURIComponent(report.slug)}`;
  const ogSummary = formatOgSummary(report);
  const tweetText =
    report.monthlySavings >= 50
      ? `Just ran a deterministic LLM cost audit with TokenTrim: ${ogSummary.headlineSavingsText} (${ogSummary.monthlyTransitionText}).`
      : `Just benchmarked our LLM stack with TokenTrim: ${ogSummary.headlineSavingsText} (${ogSummary.monthlyTransitionText}).`;

  const leverData = [
    {
      name: "1. Downgrade",
      fullLabel: "Model Downgrade",
      savings: report.leverSavings.modelDowngrade,
      color: "#059669",
    },
    {
      name: "2. Caching",
      fullLabel: "Prompt Caching",
      savings: report.leverSavings.promptCaching,
      color: "#0d9488",
    },
    {
      name: "3. Batch",
      fullLabel: "Batch Pricing",
      savings: report.leverSavings.batchPricing,
      color: "#0284c7",
    },
    {
      name: "4. Routing",
      fullLabel: "Smart Routing (25%)",
      savings: report.leverSavings.smartRouting,
      color: "#4f46e5",
    },
    {
      name: "5. Meterline",
      fullLabel: "Meterline Committed (20%)",
      savings: report.leverSavings.committedCapacity,
      color: "#7c3aed",
    },
  ];

  return (
    <div className="space-y-8">
      <section aria-labelledby="public-report-heading" className="space-y-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Deterministic December 2026 Audit</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-medium text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Personal details stripped from public link</span>
          </span>
        </div>

        <h1
          id="public-report-heading"
          className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-4xl dark:text-zinc-50"
        >
          {report.monthlySavings >= 50
            ? `Projected Annual Savings: ${formatUsd(report.annualSavings)}`
            : "LLM Stack Cost Audit: Already Well-Optimized"}
        </h1>

        <p className="max-w-3xl text-sm leading-6 text-zinc-700 sm:text-base dark:text-zinc-300">
          {ogSummary.description}
        </p>

        <PublicReportActions shareUrl={shareUrl} tweetText={tweetText} />
      </section>

      {/* Headline KPI Cards */}
      <section
        aria-label="Headline cost summary"
        className="grid gap-4 sm:grid-cols-3"
      >
        <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Current Monthly Spend
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-zinc-950 tabular-nums dark:text-zinc-50">
            {formatUsd(report.currentMonthlySpend)}
          </p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Unoptimized list rate baseline
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-white p-5 shadow-xs dark:border-emerald-900/60 dark:bg-zinc-900">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
            Optimized Monthly Spend
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight text-emerald-700 tabular-nums dark:text-emerald-400">
            {formatUsd(report.optimizedMonthlySpend)}
          </p>
          <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
            Saves {formatUsd(report.monthlySavings)}/mo ({report.savingsPercent}
            %)
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-700 bg-emerald-700 p-5 text-white shadow-xs dark:border-emerald-600 dark:bg-emerald-800">
          <p className="text-xs font-medium uppercase tracking-wider text-emerald-100">
            Projected Annual Savings
          </p>
          <p className="mt-2 font-mono text-3xl font-semibold tracking-tight tabular-nums">
            {formatUsd(report.annualSavings)}
          </p>
          <p className="mt-1 text-xs text-emerald-100">
            12-month impact across 5 sequential levers
          </p>
        </div>
      </section>

      {/* High-impact Meterline callout when monthly savings exceed $1,000 */}
      {report.monthlySavings > 1000 && (
        <section
          aria-labelledby="meterline-callout-heading"
          className="flex flex-col gap-4 rounded-2xl border border-emerald-300 bg-emerald-50/70 p-6 sm:flex-row sm:items-center sm:justify-between dark:border-emerald-800 dark:bg-emerald-950/30"
        >
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
              <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Meterline Committed Capacity &amp; Routing Gateway</span>
            </div>
            <h2
              id="meterline-callout-heading"
              className="text-lg font-semibold text-zinc-950 dark:text-zinc-50"
            >
              Capture the full 20% committed discount without code rewrites
            </h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300">
              At {formatUsd(report.monthlySavings)}/month in savings, Meterline
              can unify provider billing and enforce automated lightweight
              routing at the gateway layer.
            </p>
          </div>
          <Link
            href="/"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800"
          >
            <span>Model your own stack</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </section>
      )}

      {/* Sequential Lever Breakdown Chart + Table */}
      <section
        aria-labelledby="public-lever-heading"
        className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <BarChart3
              className="h-5 w-5 text-emerald-700 dark:text-emerald-400"
              aria-hidden="true"
            />
            <h2
              id="public-lever-heading"
              className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              Monthly Savings by Sequential Lever
            </h2>
          </div>
          <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums dark:text-emerald-400">
            Total: {formatUsd(report.monthlySavings)}/mo
          </span>
        </div>

        <p className="mt-1.5 text-xs leading-5 text-zinc-600 dark:text-zinc-400">
          Levers apply sequentially (Model Downgrade &rarr; Prompt Caching on
          recommended model &rarr; Batch Pricing on remaining non-cached spend
          &rarr; Smart Routing on 25% of non-batch requests &rarr; Meterline 20%
          Committed Capacity) with zero double-counting.
        </p>

        <PublicReportChartSection data={leverData} />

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
      </section>

      {/* Per-Line Breakdown */}
      <section aria-labelledby="public-lines-heading" className="space-y-4">
        <h2
          id="public-lines-heading"
          className="text-lg font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
        >
          Workload Line Breakdown
        </h2>

        {report.lines.map((line) => (
          <article
            key={line.id}
            className="space-y-3 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
                    {line.name}
                  </h3>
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
                    className="h-4 w-4 text-emerald-700 dark:text-emerald-400"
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
          </article>
        ))}
      </section>
    </div>
  );
}

async function SharedReportContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const report = await getPublicReportBySlug(slug);

  if (!report) {
    notFound();
  }

  return <PublicReportBody report={report} />;
}

export default function SharedReportPage({ params }: PageProps<"/r/[slug]">) {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <header className="border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white"
              aria-hidden="true"
            >
              <Calculator className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                TokenTrim
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                by Meterline
              </p>
            </div>
          </Link>

          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <span>Audit your stack</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-6 py-10">
        <Suspense
          fallback={
            <div className="rounded-2xl border border-zinc-200 bg-white p-8 text-sm text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              Loading TokenTrim audit report...
            </div>
          }
        >
          <SharedReportContent params={params} />
        </Suspense>
      </main>

      <footer className="border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-6 text-xs text-zinc-600 sm:flex-row sm:items-center sm:justify-between dark:text-zinc-400">
          <p>TokenTrim &middot; Meterline LLM Cost Optimizer</p>
          <p>
            Personal details stripped &middot; 100% deterministic December 2026
            pricing
          </p>
        </div>
      </footer>
    </div>
  );
}
