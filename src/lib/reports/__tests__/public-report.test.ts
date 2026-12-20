import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import {
  setReportsRepositoryForTests,
  type ReportsRepository,
} from "@/lib/db/reports-store";
import {
  formatOgSummary,
  getPublicReportBySlug,
  isValidPublicSlug,
  toPublicReport,
} from "../public-report";

describe("Public Report Privacy Stripping & OG Metadata", () => {
  afterEach(() => {
    setReportsRepositoryForTests(null);
    vi.restoreAllMocks();
  });

  it("strips accidental PII keys while preserving models, volumes, levers, and savings", () => {
    const analysis = calculateWorkloadCost([
      {
        name: "Support Chat",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 200_000,
        avgInputTokens: 1_500,
        avgOutputTokens: 300,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0.5,
        batchShare: 0,
      },
    ]);

    const rawRecordWithAccidentalPii = {
      id: "rep-123",
      publicSlug: "ib70gfwgZw",
      email: "secret@company.com",
      companyName: "Secret Corp",
      company_name: "Secret Corp",
      role: "CTO",
      monthlySpendBand: "$10k–$50k/mo",
      monthly_spend_band: "$10k–$50k/mo",
      leads: [{ email: "leak@company.com" }],
      workload: [],
      results: analysis,
      currentMonthlySpend: analysis.headline.currentMonthlySpend,
      optimizedMonthlySpend: analysis.headline.optimizedMonthlySpend,
      monthlySavings: analysis.headline.totalMonthlySavings,
      annualSavings: analysis.headline.annualSavings,
      createdAt: "2026-12-19T06:00:00.000Z",
    };

    const publicReport = toPublicReport(rawRecordWithAccidentalPii);
    expect(publicReport).not.toBeNull();

    const serialized = JSON.stringify(publicReport);
    expect(serialized).not.toContain("secret@company.com");
    expect(serialized).not.toContain("Secret Corp");
    expect(serialized).not.toContain("CTO");
    expect(serialized).not.toContain("leak@company.com");
    expect(serialized).not.toContain("monthlySpendBand");

    expect(publicReport?.slug).toBe("ib70gfwgZw");
    expect(publicReport?.annualSavings).toBe(analysis.headline.annualSavings);
    expect(publicReport?.lines).toHaveLength(1);
    expect(publicReport?.leverSavings.modelDowngrade).toBe(
      analysis.leverSavings.modelDowngrade,
    );
  });

  it("rejects path traversal and malformed slugs before hitting the database", async () => {
    const getReportBySlugSpy = vi.fn();
    const mockRepo: ReportsRepository = {
      isConfigured: () => true,
      createReport: vi.fn(),
      getReportBySlug: getReportBySlugSpy,
      createLead: vi.fn(),
    };
    setReportsRepositoryForTests(mockRepo);

    expect(isValidPublicSlug("../etc/passwd")).toBe(false);
    expect(isValidPublicSlug("foo/bar")).toBe(false);
    expect(isValidPublicSlug("abc")).toBe(false);
    expect(isValidPublicSlug("ib70gfwgZw")).toBe(true);

    expect(await getPublicReportBySlug("../etc/passwd")).toBeNull();
    expect(await getPublicReportBySlug("bad slug!")).toBeNull();
    expect(getReportBySlugSpy).not.toHaveBeenCalled();
  });

  it("formats OG metadata dollar strings accurately and handles <$50/mo lean stacks cleanly", () => {
    const highSavings = toPublicReport({
      publicSlug: "ib70gfwgZw",
      results: {
        headline: {
          currentMonthlySpend: 3680,
          optimizedMonthlySpend: 111.93,
          totalMonthlySavings: 3568.07,
          annualSavings: 42816.84,
          savingsPercent: 97,
        },
        leverSavings: {
          modelDowngrade: 3200,
          promptCaching: 100,
          batchPricing: 200,
          smartRouting: 40,
          committedCapacity: 28.07,
        },
        lines: [
          {
            id: "line-1",
            name: "Support Chat",
            taskType: "chat",
            qualityRequirement: "good enough is fine",
            currentModel: {
              provider: "anthropic",
              modelId: "claude-opus-5-5",
              displayName: "Claude Opus 5.5",
              qualityTier: "frontier",
            },
            recommendedModel: {
              provider: "deepseek",
              modelId: "deepseek-flash",
              displayName: "DeepSeek-V4.1 Flash",
              qualityTier: "mid",
            },
            smartRoutedToModel: null,
            currentMonthlySpend: 3680,
            optimizedMonthlySpend: 111.93,
            totalMonthlySavings: 3568.07,
            annualSavings: 42816.84,
            savingsPercent: 97,
            leverSavings: {
              modelDowngrade: 3200,
              promptCaching: 100,
              batchPricing: 200,
              smartRouting: 40,
              committedCapacity: 28.07,
            },
            reason: "Switch model.",
            alternatives: [],
          },
        ],
      },
      createdAt: "2026-12-19T06:00:00.000Z",
    });

    const highOg = formatOgSummary(highSavings!);
    expect(highOg.headlineSavingsText).toBe("$42,817/yr saved");
    expect(highOg.title).toContain("$3,568/mo");
    expect(highOg.monthlyTransitionText).toBe("$3,680/mo -> $112/mo");
    expect(highOg.badgeText).toBe("97% reduction");

    const leanReport = toPublicReport({
      publicSlug: "lean123456",
      results: {
        headline: {
          currentMonthlySpend: 100,
          optimizedMonthlySpend: 80,
          totalMonthlySavings: 20,
          annualSavings: 240,
          savingsPercent: 20,
        },
        leverSavings: {
          modelDowngrade: 0,
          promptCaching: 0,
          batchPricing: 0,
          smartRouting: 0,
          committedCapacity: 20,
        },
        lines: [],
      },
      createdAt: "2026-12-19T06:00:00.000Z",
    });

    const leanOg = formatOgSummary(leanReport!);
    expect(leanOg.headlineSavingsText).toBe("Already optimized");
    expect(leanOg.badgeText).toContain("Already");
    expect(leanOg.title).toContain("Already Optimized");
  });

  it("resolves missing report lookups cleanly to null", async () => {
    const mockRepo: ReportsRepository = {
      isConfigured: () => true,
      createReport: vi.fn(),
      getReportBySlug: vi.fn().mockResolvedValue({
        ok: false,
        code: "not_found",
        message: "Not found",
      }),
      createLead: vi.fn(),
    };
    setReportsRepositoryForTests(mockRepo);

    const missing = await getPublicReportBySlug("missingSlug1");
    expect(missing).toBeNull();
  });
});
