import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import * as reportsStore from "@/lib/db/reports-store";
import {
  setReportsRepositoryForTests,
  type CreateLeadInput,
  type CreateReportInput,
  type ReportsRepository,
  type StoredLeadRecord,
  type StoredReportRecord,
} from "@/lib/db/reports-store";
import {
  buildReportEmailContent,
  escapeHtml,
  sendReportEmail,
} from "@/lib/email/resend";
import { classifySavingsTier } from "@/lib/results/tiers";
import {
  RATE_LIMIT_MAX_REQUESTS,
  reconcileDailySpendDurable,
  reserveDailySpendDurable,
  resetSecurityCountersForTests,
} from "@/lib/security/rate-limit";
import { CreateLeadRequestSchema } from "../schema";
import { POST as postReport } from "@/app/api/reports/route";
import { POST as postLead } from "@/app/api/leads/route";

class InMemoryTestReportsRepository implements ReportsRepository {
  public readonly reports: StoredReportRecord[] = [];
  public readonly leads: StoredLeadRecord[] = [];

  isConfigured(): boolean {
    return true;
  }

  async createReport(input: CreateReportInput) {
    const record: StoredReportRecord = {
      id: `rep-${this.reports.length + 1}`,
      publicSlug: input.publicSlug,
      workload: input.workload,
      results: input.results,
      currentMonthlySpend: input.results.headline.currentMonthlySpend,
      optimizedMonthlySpend: input.results.headline.optimizedMonthlySpend,
      monthlySavings: input.results.headline.totalMonthlySavings,
      annualSavings: input.results.headline.annualSavings,
      createdAt: new Date().toISOString(),
    };
    this.reports.push(record);
    return { ok: true as const, data: record };
  }

  async getReportBySlug(slug: string) {
    const found = this.reports.find((r) => r.publicSlug === slug);
    if (!found) {
      return {
        ok: false as const,
        code: "not_found" as const,
        message: "Not found",
      };
    }
    return { ok: true as const, data: found };
  }

  async createLead(input: CreateLeadInput) {
    const record: StoredLeadRecord = {
      id: `lead-${this.leads.length + 1}`,
      reportId: input.reportId,
      createdAt: new Date().toISOString(),
    };
    this.leads.push(record);
    return { ok: true as const, data: record };
  }
}

const SAMPLE_WORKLOAD_LINE = {
  name: "Support Chat",
  provider: "anthropic" as const,
  modelId: "claude-opus-5-5",
  requestsPerMonth: 250_000,
  avgInputTokens: 1_500,
  avgOutputTokens: 300,
  taskType: "chat" as const,
  qualityRequirement: "good enough is fine" as const,
  repeatedPrefixShare: 0.4,
  batchShare: 0,
};

describe("Day 4 Tiers, Leads, Reports, Email & Rate Limits", () => {
  beforeEach(() => {
    resetSecurityCountersForTests();
    vi.unstubAllEnvs();
  });

  afterEach(() => {
    setReportsRepositoryForTests(null);
    vi.restoreAllMocks();
  });

  it("classifies savings tiers accurately across <$50, $50-$1000, and >$1000/month", () => {
    const low = classifySavingsTier(18.5);
    expect(low.tier).toBe("alert_only");
    expect(low.alertOnly).toBe(true);

    const boundaryStandard = classifySavingsTier(50);
    expect(boundaryStandard.tier).toBe("standard");
    expect(boundaryStandard.alertOnly).toBe(false);

    const mid = classifySavingsTier(740);
    expect(mid.tier).toBe("standard");
    expect(mid.alertOnly).toBe(false);

    const high = classifySavingsTier(1250);
    expect(high.tier).toBe("meterline_priority");
    expect(high.alertOnly).toBe(false);
  });

  it("validates lead payloads with Zod and rejects malformed emails or oversized fields", () => {
    const minimal = CreateLeadRequestSchema.safeParse({
      email: "finops@meterline.io",
      alertOnly: true,
      reportSlug: "AbCdEf1234",
    });
    expect(minimal.success).toBe(true);

    const full = CreateLeadRequestSchema.safeParse({
      email: "vp@acme.com",
      companyName: "Acme Corp",
      role: "VP Engineering",
      monthlySpendBand: "$10k–$50k/mo",
      alertOnly: false,
      lines: [SAMPLE_WORKLOAD_LINE],
    });
    expect(full.success).toBe(true);

    const badEmail = CreateLeadRequestSchema.safeParse({
      email: "not-an-email",
      alertOnly: false,
      reportSlug: "AbCdEf1234",
    });
    expect(badEmail.success).toBe(false);

    const oversizedCompany = CreateLeadRequestSchema.safeParse({
      email: "vp@acme.com",
      companyName: "x".repeat(121),
      alertOnly: false,
      reportSlug: "AbCdEf1234",
    });
    expect(oversizedCompany.success).toBe(false);
  });

  it("ignores spoofed client totals in POST /api/reports and persists deterministic server math", async () => {
    const mockRepo = new InMemoryTestReportsRepository();
    setReportsRepositoryForTests(mockRepo);

    const expected = calculateWorkloadCost([SAMPLE_WORKLOAD_LINE]);

    const req = new Request("http://localhost/api/reports", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.25",
      },
      body: JSON.stringify({
        lines: [SAMPLE_WORKLOAD_LINE],
        // Attempt to spoof headline savings
        headline: {
          currentMonthlySpend: 999_999,
          optimizedMonthlySpend: 1,
          totalMonthlySavings: 999_998,
          annualSavings: 11_999_976,
        },
      }),
    });

    const res = await postReport(req);
    expect(res.status).toBe(201);
    const json = (await res.json()) as {
      ok: boolean;
      slug: string;
      reportUrl: string;
      savings: typeof expected.headline;
    };

    expect(json.ok).toBe(true);
    expect(json.slug).toHaveLength(10);
    expect(json.reportUrl).toBe(`/r/${json.slug}`);
    expect(json.savings.currentMonthlySpend).toBe(
      expected.headline.currentMonthlySpend,
    );
    expect(json.savings.totalMonthlySavings).toBe(
      expected.headline.totalMonthlySavings,
    );
    expect(mockRepo.reports[0].monthlySavings).toBe(
      expected.headline.totalMonthlySavings,
    );
  });

  it("escapes HTML in Resend emails and degrades gracefully when RESEND_API_KEY is unset", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const results = calculateWorkloadCost([SAMPLE_WORKLOAD_LINE]);

    const content = buildReportEmailContent({
      toEmail: "cto@acme.com",
      publicSlug: "slug123456",
      results,
      alertOnly: false,
      companyName: `<script>alert("xss")</script> & Co`,
    });

    expect(escapeHtml(`<a>"test"</a>`)).toBe(
      "&lt;a&gt;&quot;test&quot;&lt;/a&gt;",
    );
    expect(content.html).not.toContain("<script>");
    expect(content.html).toContain(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; Co",
    );
    expect(content.html).toContain("/r/slug123456");

    const outcome = await sendReportEmail({
      toEmail: "cto@acme.com",
      publicSlug: "slug123456",
      results,
      alertOnly: false,
      companyName: "Acme",
    });

    expect(outcome.emailSent).toBe(false);
    expect(outcome.reason).toBe("email_not_configured");
  });

  it("enforces per-IP rate limiting (HTTP 429 + Retry-After) on /api/reports and /api/leads", async () => {
    const mockRepo = new InMemoryTestReportsRepository();
    setReportsRepositoryForTests(mockRepo);

    const ip = "203.0.113.99";

    // Exhaust /api/reports quota
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      const res = await postReport(
        new Request("http://localhost/api/reports", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify({ lines: [SAMPLE_WORKLOAD_LINE] }),
        }),
      );
      expect(res.status).toBe(201);
    }

    const blockedReport = await postReport(
      new Request("http://localhost/api/reports", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({ lines: [SAMPLE_WORKLOAD_LINE] }),
      }),
    );
    expect(blockedReport.status).toBe(429);
    expect(Number(blockedReport.headers.get("Retry-After"))).toBeGreaterThan(0);

    // Exhaust /api/leads quota independently
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      const res = await postLead(
        new Request("http://localhost/api/leads", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-forwarded-for": ip,
          },
          body: JSON.stringify({
            email: "user@example.com",
            alertOnly: false,
            lines: [SAMPLE_WORKLOAD_LINE],
          }),
        }),
      );
      expect(res.status).toBe(201);
    }

    const blockedLead = await postLead(
      new Request("http://localhost/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": ip,
        },
        body: JSON.stringify({
          email: "user@example.com",
          alertOnly: false,
          lines: [SAMPLE_WORKLOAD_LINE],
        }),
      }),
    );
    expect(blockedLead.status).toBe(429);
    expect(Number(blockedLead.headers.get("Retry-After"))).toBeGreaterThan(0);
  });

  it("uses atomic Supabase RPCs for durable daily spend and falls back cleanly on RPC error", async () => {
    const rpcMock = vi
      .fn()
      .mockResolvedValueOnce({
        data: [{ allowed: true, spent_usd: "0.01" }],
        error: null,
      })
      .mockResolvedValueOnce({
        data: "0.002",
        error: null,
      })
      .mockResolvedValueOnce({
        data: null,
        error: { message: "rpc unavailable" },
      });

    vi.spyOn(reportsStore, "getSupabaseAdminClient").mockReturnValue({
      rpc: rpcMock,
    } as unknown as ReturnType<typeof reportsStore.getSupabaseAdminClient>);

    const now = Date.UTC(2026, 11, 19, 6, 0, 0);
    const reserved = await reserveDailySpendDurable(0.01, now);
    expect(reserved.allowed).toBe(true);
    expect(reserved.spentTodayUsd).toBe(0.01);
    expect(rpcMock).toHaveBeenCalledWith("reserve_intake_spend", {
      p_utc_day: "2026-12-19",
      p_reserve: 0.01,
      p_cap: 4.5,
    });

    const reconciled = await reconcileDailySpendDurable(0.01, 0.002, now);
    expect(reconciled).toBe(0.002);
    expect(rpcMock).toHaveBeenCalledWith("reconcile_intake_spend", {
      p_utc_day: "2026-12-19",
      p_reserved: 0.01,
      p_actual: 0.002,
    });

    // When RPC fails, falls back cleanly to in-memory spend cap store
    const fallbackReserve = await reserveDailySpendDurable(0.01, now);
    expect(fallbackReserve.allowed).toBe(true);
    expect(fallbackReserve.spentTodayUsd).toBeCloseTo(0.012, 6);
  });
});
