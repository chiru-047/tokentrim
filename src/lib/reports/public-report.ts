import { cache } from "react";
import type {
  LeverSavingsBreakdown,
  WorkloadLineResult,
} from "@/lib/cost-engine";
import { getReportsRepository } from "@/lib/db/reports-store";

export const PUBLIC_SLUG_REGEX = /^[A-Za-z0-9_-]{6,24}$/;

export interface PublicReportView {
  slug: string;
  createdAt: string;
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  monthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  leverSavings: LeverSavingsBreakdown;
  lines: WorkloadLineResult[];
  primarySwitchLabel: string | null;
}

export interface OgSummaryCopy {
  title: string;
  description: string;
  headlineSavingsText: string;
  badgeText: string;
  monthlyTransitionText: string;
  primarySwitchText: string;
}

export function isValidPublicSlug(slug: string): boolean {
  return PUBLIC_SLUG_REGEX.test(slug);
}

function safeNumber(value: unknown, fallback = 0): number {
  const num = Number(value);
  return Number.isFinite(num) ? num : fallback;
}

function sanitizeLineResult(raw: unknown, index: number): WorkloadLineResult | null {
  if (!raw || typeof raw !== "object") return null;
  const line = raw as Record<string, unknown>;
  const currentModel = (line.currentModel ?? {}) as Record<string, unknown>;
  const recommendedModel = (line.recommendedModel ?? {}) as Record<
    string,
    unknown
  >;
  const lever = (line.leverSavings ?? {}) as Record<string, unknown>;
  const smart =
    line.smartRoutedToModel && typeof line.smartRoutedToModel === "object"
      ? (line.smartRoutedToModel as Record<string, unknown>)
      : null;

  const alternativesRaw = Array.isArray(line.alternatives)
    ? line.alternatives
    : [];

  return {
    id: typeof line.id === "string" ? line.id : `line-${index + 1}`,
    name: typeof line.name === "string" ? line.name : `Workload ${index + 1}`,
    taskType: line.taskType as WorkloadLineResult["taskType"],
    qualityRequirement:
      line.qualityRequirement as WorkloadLineResult["qualityRequirement"],
    currentModel: {
      provider: currentModel.provider as WorkloadLineResult["currentModel"]["provider"],
      modelId: String(currentModel.modelId ?? ""),
      displayName: String(currentModel.displayName ?? "Unknown Model"),
      qualityTier:
        currentModel.qualityTier as WorkloadLineResult["currentModel"]["qualityTier"],
    },
    recommendedModel: {
      provider:
        recommendedModel.provider as WorkloadLineResult["recommendedModel"]["provider"],
      modelId: String(recommendedModel.modelId ?? ""),
      displayName: String(recommendedModel.displayName ?? "Recommended Model"),
      qualityTier:
        recommendedModel.qualityTier as WorkloadLineResult["recommendedModel"]["qualityTier"],
    },
    smartRoutedToModel: smart
      ? {
          provider:
            smart.provider as NonNullable<
              WorkloadLineResult["smartRoutedToModel"]
            >["provider"],
          modelId: String(smart.modelId ?? ""),
          displayName: String(smart.displayName ?? ""),
        }
      : null,
    currentMonthlySpend: safeNumber(line.currentMonthlySpend),
    optimizedMonthlySpend: safeNumber(line.optimizedMonthlySpend),
    totalMonthlySavings: safeNumber(line.totalMonthlySavings),
    annualSavings: safeNumber(line.annualSavings),
    savingsPercent: safeNumber(line.savingsPercent),
    leverSavings: {
      modelDowngrade: safeNumber(lever.modelDowngrade),
      promptCaching: safeNumber(lever.promptCaching),
      batchPricing: safeNumber(lever.batchPricing),
      smartRouting: safeNumber(lever.smartRouting),
      committedCapacity: safeNumber(lever.committedCapacity),
    },
    reason: typeof line.reason === "string" ? line.reason : "",
    alternatives: alternativesRaw
      .filter((alt): alt is Record<string, unknown> => Boolean(alt && typeof alt === "object"))
      .slice(0, 3)
      .map((alt) => ({
        provider: alt.provider as WorkloadLineResult["alternatives"][number]["provider"],
        modelId: String(alt.modelId ?? ""),
        displayName: String(alt.displayName ?? ""),
        monthlyPrice: safeNumber(alt.monthlyPrice),
        qualityTier:
          alt.qualityTier as WorkloadLineResult["alternatives"][number]["qualityTier"],
        meetsQualityRequirement: Boolean(alt.meetsQualityRequirement),
        tradeOff: String(alt.tradeOff ?? ""),
      })),
  };
}

/**
 * Strips any PII fields (email, companyName, role, monthlySpendBand, etc.)
 * by explicitly whitelisting non-PII cost report attributes.
 */
export function toPublicReport(record: unknown): PublicReportView | null {
  if (!record || typeof record !== "object") return null;
  const raw = record as Record<string, unknown>;
  const slug = typeof raw.publicSlug === "string" ? raw.publicSlug : "";
  if (!isValidPublicSlug(slug)) return null;

  const results = (raw.results ?? {}) as Record<string, unknown>;
  const headline = (results.headline ?? {}) as Record<string, unknown>;
  const lever = (results.leverSavings ?? {}) as Record<string, unknown>;
  const rawLines = Array.isArray(results.lines) ? results.lines : [];

  const lines = rawLines
    .map((item, idx) => sanitizeLineResult(item, idx))
    .filter((item): item is WorkloadLineResult => item !== null);

  const currentMonthlySpend = safeNumber(
    raw.currentMonthlySpend,
    safeNumber(headline.currentMonthlySpend),
  );
  const optimizedMonthlySpend = safeNumber(
    raw.optimizedMonthlySpend,
    safeNumber(headline.optimizedMonthlySpend),
  );
  const monthlySavings = safeNumber(
    raw.monthlySavings,
    safeNumber(headline.totalMonthlySavings),
  );
  const annualSavings = safeNumber(
    raw.annualSavings,
    safeNumber(headline.annualSavings),
  );
  const savingsPercent = safeNumber(
    headline.savingsPercent,
    currentMonthlySpend > 0
      ? Math.round((monthlySavings / currentMonthlySpend) * 1000) / 10
      : 0,
  );

  const topLine = lines[0];
  const primarySwitchLabel = topLine
    ? topLine.currentModel.displayName === topLine.recommendedModel.displayName
      ? `Keep ${topLine.currentModel.displayName} + caching/batch optimization`
      : `${topLine.currentModel.displayName} -> ${topLine.recommendedModel.displayName}`
    : null;

  return {
    slug,
    createdAt:
      typeof raw.createdAt === "string"
        ? raw.createdAt
        : new Date(0).toISOString(),
    currentMonthlySpend,
    optimizedMonthlySpend,
    monthlySavings,
    annualSavings,
    savingsPercent,
    leverSavings: {
      modelDowngrade: safeNumber(lever.modelDowngrade),
      promptCaching: safeNumber(lever.promptCaching),
      batchPricing: safeNumber(lever.batchPricing),
      smartRouting: safeNumber(lever.smartRouting),
      committedCapacity: safeNumber(lever.committedCapacity),
    },
    lines,
    primarySwitchLabel,
  };
}

function formatWholeUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Math.round(Math.max(0, amount)));
}

/** Formats deterministic, PII-free Open Graph & Twitter card metadata for a report. */
export function formatOgSummary(report: PublicReportView): OgSummaryCopy {
  const currentWhole = formatWholeUsd(report.currentMonthlySpend);
  const optimizedWhole = formatWholeUsd(report.optimizedMonthlySpend);
  const monthlyWhole = formatWholeUsd(report.monthlySavings);
  const annualWhole = formatWholeUsd(report.annualSavings);
  const isAlreadyOptimized = report.monthlySavings < 50;

  if (isAlreadyOptimized) {
    return {
      title: `TokenTrim Audit: Stack Already Optimized (${currentWhole}/mo)`,
      description: `Deterministic LLM cost audit across ${report.lines.length || 1} workload(s): ${currentWhole}/mo -> ${optimizedWhole}/mo (${annualWhole}/yr projected).`,
      headlineSavingsText: "Already optimized",
      badgeText: "Already optimized (<$50/mo delta)",
      monthlyTransitionText: `${currentWhole}/mo -> ${optimizedWhole}/mo`,
      primarySwitchText:
        report.primarySwitchLabel ?? "Already on cost-optimal model tier",
    };
  }

  return {
    title: `Save ${annualWhole}/yr (${monthlyWhole}/mo) on LLM Spend | TokenTrim`,
    description: `Deterministic LLM cost audit: cut spend from ${currentWhole}/mo to ${optimizedWhole}/mo (${report.savingsPercent}% reduction) with TokenTrim by Meterline.`,
    headlineSavingsText: `${annualWhole}/yr saved`,
    badgeText: `${report.savingsPercent}% reduction`,
    monthlyTransitionText: `${currentWhole}/mo -> ${optimizedWhole}/mo`,
    primarySwitchText:
      report.primarySwitchLabel ?? "Deterministic multi-lever optimization",
  };
}

export const getPublicReportBySlug = cache(
  async (slug: string): Promise<PublicReportView | null> => {
    if (!isValidPublicSlug(slug)) {
      return null;
    }
    const repo = getReportsRepository();
    const res = await repo.getReportBySlug(slug);
    if (!res.ok) {
      return null;
    }
    return toPublicReport(res.data);
  },
);
