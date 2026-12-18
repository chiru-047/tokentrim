import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  IntakeExtractionSchema,
  IntakeRequestSchema,
  MAX_INTAKE_DESCRIPTION_CHARS,
  parseIntakeJsonOutput,
} from "../index";
import {
  DEFAULT_HARD_DAILY_CAP_USD,
  RATE_LIMIT_MAX_REQUESTS,
  checkAndConsumeIpRateLimit,
  estimateWorstCaseIntakeCostUsd,
  reconcileDailySpend,
  reserveDailySpend,
  resetSecurityCountersForTests,
} from "@/lib/security/rate-limit";
import { POST } from "@/app/api/intake/route";

describe("TokenTrim Intake Schema & Security Guardrails", () => {
  beforeEach(() => {
    resetSecurityCountersForTests();
    vi.unstubAllEnvs();
  });

  it("parses valid multi-line structured LLM output cleanly with inferredFields", () => {
    const rawLlmOutput = JSON.stringify({
      lines: [
        {
          name: "Customer Support Chat",
          provider: "anthropic",
          modelId: "claude-opus-5-5",
          requestsPerMonth: 300_000,
          avgInputTokens: 1_500,
          avgOutputTokens: 280,
          taskType: "chat",
          qualityRequirement: "good enough is fine",
          repeatedPrefixShare: 0.6,
          batchShare: 0,
          inferredFields: ["avgInputTokens", "avgOutputTokens", "repeatedPrefixShare"],
          assumptions:
            "Estimated 1,500 input tokens and 60% repeated prefix from 'long system prompt'.",
          fieldAssumptions: {
            avgInputTokens: "Typical multi-turn customer support prompt.",
          },
        },
        {
          name: "Nightly Ticket Tagging",
          provider: "openai",
          modelId: "gpt-5.4",
          requestsPerMonth: 500_000,
          avgInputTokens: 800,
          avgOutputTokens: 60,
          taskType: "classification/extraction",
          qualityRequirement: "cheapest that works",
          repeatedPrefixShare: 0.2,
          batchShare: 1,
          inferredFields: ["avgOutputTokens"],
          assumptions: "Estimated 60 output tokens for JSON tag extraction.",
        },
      ],
    });

    const parsed = parseIntakeJsonOutput(rawLlmOutput);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.lines).toHaveLength(2);
      expect(parsed.data.lines[0].inferredFields).toContain("avgInputTokens");
      expect(parsed.data.lines[1].batchShare).toBe(1);
    }
  });

  it("rejects hallucinated/unknown modelId or mismatched provider", () => {
    const hallucinated = IntakeExtractionSchema.safeParse({
      lines: [
        {
          name: "Hallucinated Workload",
          provider: "openai",
          modelId: "gpt-99-ultra-max",
          requestsPerMonth: 10_000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "good enough is fine",
          repeatedPrefixShare: 0,
          batchShare: 0,
          inferredFields: [],
          assumptions: "None.",
        },
      ],
    });
    expect(hallucinated.success).toBe(false);

    const mismatchedProvider = IntakeExtractionSchema.safeParse({
      lines: [
        {
          name: "Mismatched Provider",
          provider: "openai",
          modelId: "claude-opus-5-5",
          requestsPerMonth: 10_000,
          avgInputTokens: 500,
          avgOutputTokens: 100,
          taskType: "chat",
          qualityRequirement: "must stay frontier",
          repeatedPrefixShare: 0,
          batchShare: 0,
          inferredFields: [],
          assumptions: "None.",
        },
      ],
    });
    expect(mismatchedProvider.success).toBe(false);
  });

  it("rejects out-of-range numeric values (negative requests, batchShare > 1, avgInputTokens > max)", () => {
    const baseLine = {
      name: "Bounded Check",
      provider: "openai" as const,
      modelId: "gpt-5.4",
      requestsPerMonth: 10_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "chat" as const,
      qualityRequirement: "good enough is fine" as const,
      repeatedPrefixShare: 0.2,
      batchShare: 0.5,
      inferredFields: [],
      assumptions: "User supplied.",
    };

    expect(
      IntakeExtractionSchema.safeParse({
        lines: [{ ...baseLine, requestsPerMonth: -5 }],
      }).success,
    ).toBe(false);

    expect(
      IntakeExtractionSchema.safeParse({
        lines: [{ ...baseLine, batchShare: 1.25 }],
      }).success,
    ).toBe(false);

    expect(
      IntakeExtractionSchema.safeParse({
        lines: [{ ...baseLine, avgInputTokens: 5_000_000 }],
      }).success,
    ).toBe(false);
  });

  it("handles malformed JSON and missing required fields with structured validation failure", () => {
    const malformed = parseIntakeJsonOutput(
      "Sure! Here is your workload: { lines: [broken",
    );
    expect(malformed.ok).toBe(false);
    if (!malformed.ok) {
      expect(malformed.message).toContain("malformed JSON");
    }

    const missingFields = parseIntakeJsonOutput(
      JSON.stringify({
        lines: [{ provider: "openai", modelId: "gpt-5.4" }],
      }),
    );
    expect(missingFields.ok).toBe(false);
    if (!missingFields.ok) {
      expect(missingFields.message).toContain("schema validation");
    }
  });

  it("enforces 1,500-char prompt limit, per-IP rate limit, and $4.50 hard daily spend cap", async () => {
    // 1. Prompt length limit (>1,500 chars)
    const oversized = "a".repeat(MAX_INTAKE_DESCRIPTION_CHARS + 1);
    expect(
      IntakeRequestSchema.safeParse({ description: oversized }).success,
    ).toBe(false);

    const oversizedReq = new Request("http://localhost/api/intake", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ description: oversized }),
    });
    const oversizedRes = await POST(oversizedReq);
    expect(oversizedRes.status).toBe(400);

    // 2. Per-IP rolling-hour rate limit (10 requests/hour)
    const testIp = "203.0.113.42";
    const now = Date.UTC(2026, 11, 18, 10, 0, 0);
    for (let i = 0; i < RATE_LIMIT_MAX_REQUESTS; i++) {
      const allowed = checkAndConsumeIpRateLimit(testIp, now + i * 1000);
      expect(allowed.allowed).toBe(true);
    }
    const eleventh = checkAndConsumeIpRateLimit(testIp, now + 15_000);
    expect(eleventh.allowed).toBe(false);
    expect(eleventh.retryAfterSeconds).toBeGreaterThan(0);

    // 3. Hard daily spend cap ($4.50 UTC-day cutoff)
    const reserve = estimateWorstCaseIntakeCostUsd();
    expect(reserve).toBeGreaterThan(0);
    const first = reserveDailySpend(DEFAULT_HARD_DAILY_CAP_USD - 0.005, now);
    expect(first.allowed).toBe(true);
    const blocked = reserveDailySpend(0.01, now);
    expect(blocked.allowed).toBe(false);
    expect(blocked.dailyCapUsd).toBe(DEFAULT_HARD_DAILY_CAP_USD);

    // Reconcile downward refunds unused estimate
    const afterReconcile = reconcileDailySpend(0.01, 0.001, now);
    expect(afterReconcile).toBeLessThan(DEFAULT_HARD_DAILY_CAP_USD);
  });

  it("blocks /api/intake with HTTP 429 daily_cap_reached before calling upstream LLM", async () => {
    vi.stubEnv("GEMINI_API_KEY", "test-fake-key");
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    // Exhaust the $4.50 UTC-day cap
    const now = Date.now();
    const exhausted = reserveDailySpend(DEFAULT_HARD_DAILY_CAP_USD, now);
    expect(exhausted.allowed).toBe(true);

    const req = new Request("http://localhost/api/intake", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "198.51.100.7",
      },
      body: JSON.stringify({
        description: "We run 100k chats/month on GPT-5.4.",
      }),
    });

    const res = await POST(req);
    expect(res.status).toBe(429);
    const json = (await res.json()) as { ok: boolean; error: string; fallback: boolean };
    expect(json.ok).toBe(false);
    expect(json.fallback).toBe(true);
    expect(json.error).toBe("daily_cap_reached");
    expect(fetchSpy).not.toHaveBeenCalled();

    fetchSpy.mockRestore();
  });
});
