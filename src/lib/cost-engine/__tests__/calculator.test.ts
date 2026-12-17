import { describe, expect, it } from "vitest";
import {
  MODEL_CATALOG,
  calculateWorkloadCost,
  calculateWorkloadLine,
  computeListMonthlySpend,
  getModelById,
} from "../index";
import type { WorkloadLineInput } from "../types";

describe("TokenTrim Cost Engine", () => {
  it("contains 18+ verified models across all 6 required providers", () => {
    expect(MODEL_CATALOG.length).toBeGreaterThanOrEqual(18);

    const providers = new Set(MODEL_CATALOG.map((m) => m.provider));
    expect(providers).toEqual(
      new Set([
        "openai",
        "anthropic",
        "google",
        "mistral",
        "deepseek",
        "together",
      ]),
    );
  });

  it("computes exact baseline list token math", () => {
    const gpt54 = getModelById("gpt-5.4", "openai");
    // 2M requests * 1,000 input = 2B input ($2.50/1M -> $5,000)
    // 2M requests * 250 output = 500M output ($15.00/1M -> $7,500)
    const spend = computeListMonthlySpend(gpt54, 2_000_000_000, 500_000_000);
    expect(spend).toBe(12_500);
  });

  it("selects quality-tier downgrades cleanly across task types and quality requirements", () => {
    const baseInput: Omit<WorkloadLineInput, "taskType" | "qualityRequirement"> =
      {
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 100_000,
        avgInputTokens: 1_000,
        avgOutputTokens: 250,
        repeatedPrefixShare: 0,
        batchShare: 0,
      };

    // Must stay frontier on agentic/multi-step -> gpt-5 ($1.25/$10.00) is cheapest frontier
    const agenticFrontier = calculateWorkloadLine({
      ...baseInput,
      taskType: "agentic/multi-step",
      qualityRequirement: "must stay frontier",
    });
    expect(agenticFrontier.recommendedModel.modelId).toBe("gpt-5");
    expect(agenticFrontier.recommendedModel.qualityTier).toBe("frontier");

    // Good enough is fine on classification/extraction -> claude-haiku-5-5 ($0.10/$0.50, mid tier)
    const classificationMid = calculateWorkloadLine({
      ...baseInput,
      taskType: "classification/extraction",
      qualityRequirement: "good enough is fine",
    });
    expect(classificationMid.recommendedModel.modelId).toBe("claude-haiku-5-5");
    expect(classificationMid.recommendedModel.qualityTier).toBe("mid");

    // Cheapest that works on summarisation -> ministral-3b-latest ($0.10/$0.10, lightweight)
    const summaryCheapest = calculateWorkloadLine({
      ...baseInput,
      taskType: "summarisation",
      qualityRequirement: "cheapest that works",
    });
    expect(summaryCheapest.recommendedModel.modelId).toBe(
      "ministral-3b-latest",
    );
  });

  it("applies prompt caching math accurately using write and read cache rates", () => {
    // DeepSeek-V4.1 Flash is already the cheapest frontier for classification/extraction?
    // Actually claude-haiku-5-5 is cheaper ($0.10/$0.50 vs $0.30/$1.20), so test on gpt-5
    // for agentic/multi-step + must stay frontier so recommendedModel === gpt-5.
    // 1M requests * 1,000 input = 1B input ($1.25/1M = $1,250)
    // 1M requests * 100 output = 100M output ($10.00/1M = $1,000)
    // Current spend = $2,250. repeatedPrefixShare = 0.8 -> 800M cached input tokens.
    // Baseline cached tokens = 800 * $1.25 = $1,000.
    // Effective cache price = 0.9 * $0.125 + 0.1 * $1.25 = $0.1125 + $0.125 = $0.2375 / 1M.
    // Actual cached cost = 800 * $0.2375 = $190. Caching savings = $1,000 - $190 = $810.
    const result = calculateWorkloadLine({
      provider: "openai",
      modelId: "gpt-5",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 100,
      taskType: "agentic/multi-step",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: 0.8,
      batchShare: 0,
    });

    expect(result.recommendedModel.modelId).toBe("gpt-5");
    expect(result.leverSavings.modelDowngrade).toBe(0);
    expect(result.leverSavings.promptCaching).toBe(810);
    expect(result.leverSavings.batchPricing).toBe(0);
    expect(result.leverSavings.smartRouting).toBe(0);
    // Remaining after caching = $2,250 - $810 = $1,440; 20% committed = $288
    expect(result.leverSavings.committedCapacity).toBe(288);
    expect(result.optimizedMonthlySpend).toBe(1_152);
  });

  it("applies batch pricing only to non-cached spend and respects zero-batch providers", () => {
    // Ministral 3 3B supports 50% batch and no prompt caching:
    // 1M requests * 1,000 in + 1,000 out -> 1B in ($100) + 1B out ($100) = $200.
    // batchShare = 0.6 -> $200 * 0.6 * 0.5 = $60 batch savings.
    const mistralBatch = calculateWorkloadLine({
      provider: "mistral",
      modelId: "ministral-3b-latest",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 1_000,
      taskType: "chat",
      qualityRequirement: "cheapest that works",
      repeatedPrefixShare: 0.5,
      batchShare: 0.6,
    });

    expect(mistralBatch.leverSavings.promptCaching).toBe(0);
    expect(mistralBatch.leverSavings.batchPricing).toBe(60);
    // Remaining = $140; 20% committed = $28 -> optimized = $112
    expect(mistralBatch.leverSavings.committedCapacity).toBe(28);
    expect(mistralBatch.optimizedMonthlySpend).toBe(112);

    // DeepSeek-V4 Pro has batchDiscountRate = 0 on Peak rates
    const deepseekNoBatch = calculateWorkloadLine({
      provider: "deepseek",
      modelId: "deepseek-v4-pro",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "code generation",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: 0,
      batchShare: 1,
    });
    expect(deepseekNoBatch.recommendedModel.modelId).toBe("deepseek-v4-pro");
    expect(deepseekNoBatch.leverSavings.batchPricing).toBe(0);
  });

  it("applies smart routing on 25% of non-batch requests for eligible higher-tier tasks", () => {
    // DeepSeek-V4 Pro on chat + must stay frontier stays on deepseek-v4-pro (cheapest frontier chat).
    // 1M requests * 1,000 in + 1,000 out:
    //   deepseek-v4-pro = 1B * $1.32 ($1,320) + 1B * $3.96 ($3,960) = $5,280.
    //   deepseek-flash (smallest DeepSeek) = 1B * $0.30 ($300) + 1B * $1.20 ($1,200) = $1,500.
    // With batchShare = 0.2 -> non-batch = 0.8 -> routed fraction = 0.8 * 0.25 = 0.20.
    // Smart routing savings = ($5,280 - $1,500) * 0.20 = $3,780 * 0.20 = $756.
    const result = calculateWorkloadLine({
      provider: "deepseek",
      modelId: "deepseek-v4-pro",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 1_000,
      taskType: "chat",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: 0,
      batchShare: 0.2,
    });

    expect(result.recommendedModel.modelId).toBe("deepseek-v4-pro");
    expect(result.smartRoutedToModel?.modelId).toBe("deepseek-flash");
    expect(result.leverSavings.smartRouting).toBe(756);
    // Remaining before committed = $5,280 - $756 = $4,524; 20% committed = $904.80
    expect(result.leverSavings.committedCapacity).toBe(904.8);
    expect(result.optimizedMonthlySpend).toBe(3_619.2);
  });

  it("does not enable smart routing on code generation or agentic/multi-step tasks", () => {
    const codeWorkload = calculateWorkloadLine({
      provider: "deepseek",
      modelId: "deepseek-v4-pro",
      requestsPerMonth: 100_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "code generation",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: 0,
      batchShare: 0,
    });

    expect(codeWorkload.smartRoutedToModel).toBeNull();
    expect(codeWorkload.leverSavings.smartRouting).toBe(0);
  });

  it("handles already-optimal and zero-volume workloads without spurious savings", () => {
    const alreadyOptimal = calculateWorkloadLine({
      provider: "mistral",
      modelId: "ministral-3b-latest",
      requestsPerMonth: 500_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 1_000,
      taskType: "chat",
      qualityRequirement: "cheapest that works",
      repeatedPrefixShare: 0,
      batchShare: 0,
    });

    // $1000 * 0.10/1M * 2 = $100 list spend -> zero downgrade/cache/batch/routing, flat 20% committed
    expect(alreadyOptimal.currentMonthlySpend).toBe(100);
    expect(alreadyOptimal.leverSavings.modelDowngrade).toBe(0);
    expect(alreadyOptimal.leverSavings.promptCaching).toBe(0);
    expect(alreadyOptimal.leverSavings.batchPricing).toBe(0);
    expect(alreadyOptimal.leverSavings.smartRouting).toBe(0);
    expect(alreadyOptimal.leverSavings.committedCapacity).toBe(20);
    expect(alreadyOptimal.optimizedMonthlySpend).toBe(80);
    expect(alreadyOptimal.annualSavings).toBe(240);

    const zeroVolume = calculateWorkloadLine({
      provider: "openai",
      modelId: "gpt-5.4",
      requestsPerMonth: 0,
      avgInputTokens: 1_000,
      avgOutputTokens: 500,
      taskType: "chat",
      qualityRequirement: "must stay frontier",
      repeatedPrefixShare: 0.5,
      batchShare: 0.5,
    });
    expect(zeroVolume.currentMonthlySpend).toBe(0);
    expect(zeroVolume.optimizedMonthlySpend).toBe(0);
    expect(zeroVolume.totalMonthlySavings).toBe(0);
  });

  it("never double-counts: applies caching and batch only to the downgraded model's price and non-cached spend", () => {
    // Current: Claude Opus 5.5 ($4.00 in / $20.00 out)
    // 1M requests * 1,000 in + 200 out -> $4,000 + $4,000 = $8,000 baseline
    // Task: classification/extraction, good enough is fine -> downgrades to Claude Haiku 5.5 ($0.10 in / $0.50 out)
    // Recommended list spend = 1B * $0.10/1M ($100) + 200M * $0.50/1M ($100) = $200
    // Lever 1 (Model Downgrade): $8,000 - $200 = $7,800
    // Lever 2 (Prompt Caching on Haiku, repeatedPrefixShare = 0.5):
    //   500M cached input tokens: baseline $50 vs effective rate (0.9 * 0.01 + 0.1 * 0.125 = 0.0215) -> $10.75
    //   Caching savings = $50 - $10.75 = $39.25 (NOT computed on Opus!)
    // Lever 3 (Batch Pricing on Haiku non-cached spend only, batchShare = 0.5):
    //   Non-cached spend = $50 uncached input + $100 output = $150 (excludes $10.75 cached spend!)
    //   Batch savings = $150 * 0.5 * 0.5 = $37.50
    // Lever 4 (Smart Routing): $0 (classification/extraction)
    // Remaining = $200 - $39.25 - $37.50 = $123.25
    // Lever 5 (Meterline 20% Committed): $123.25 * 0.20 = $24.65
    // Optimized monthly spend = $98.60
    const result = calculateWorkloadLine({
      provider: "anthropic",
      modelId: "claude-opus-5-5",
      requestsPerMonth: 1_000_000,
      avgInputTokens: 1_000,
      avgOutputTokens: 200,
      taskType: "classification/extraction",
      qualityRequirement: "good enough is fine",
      repeatedPrefixShare: 0.5,
      batchShare: 0.5,
    });

    expect(result.currentModel.modelId).toBe("claude-opus-5-5");
    expect(result.recommendedModel.modelId).toBe("claude-haiku-5-5");
    expect(result.currentMonthlySpend).toBe(8_000);
    expect(result.leverSavings.modelDowngrade).toBe(7_800);
    expect(result.leverSavings.promptCaching).toBe(39.25);
    expect(result.leverSavings.batchPricing).toBe(37.5);
    expect(result.leverSavings.smartRouting).toBe(0);
    expect(result.leverSavings.committedCapacity).toBe(24.65);
    expect(result.optimizedMonthlySpend).toBe(98.6);
    expect(result.totalMonthlySavings).toBe(7_901.4);

    // Exact accounting identity: sum of all 5 levers equals total monthly savings
    const leverSum =
      result.leverSavings.modelDowngrade +
      result.leverSavings.promptCaching +
      result.leverSavings.batchPricing +
      result.leverSavings.smartRouting +
      result.leverSavings.committedCapacity;
    expect(leverSum).toBeCloseTo(result.totalMonthlySavings, 2);
  });

  it("aggregates multi-line workloads, annual savings, and top 3 alternatives accurately", () => {
    const analysis = calculateWorkloadCost([
      {
        name: "Support Chat",
        provider: "openai",
        modelId: "gpt-5.4",
        requestsPerMonth: 200_000,
        avgInputTokens: 1_200,
        avgOutputTokens: 300,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0.4,
        batchShare: 0,
      },
      {
        name: "Nightly Ticket Tagging",
        provider: "anthropic",
        modelId: "claude-sonnet-5-5",
        requestsPerMonth: 500_000,
        avgInputTokens: 800,
        avgOutputTokens: 100,
        taskType: "classification/extraction",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0.25,
        batchShare: 0.9,
      },
    ]);

    expect(analysis.lines).toHaveLength(2);
    for (const line of analysis.lines) {
      expect(line.alternatives).toHaveLength(3);
      expect(line.reason.length).toBeGreaterThan(20);
    }

    const expectedCurrent =
      analysis.lines[0].currentMonthlySpend +
      analysis.lines[1].currentMonthlySpend;
    const expectedOptimized =
      analysis.lines[0].optimizedMonthlySpend +
      analysis.lines[1].optimizedMonthlySpend;

    expect(analysis.headline.currentMonthlySpend).toBeCloseTo(
      expectedCurrent,
      2,
    );
    expect(analysis.headline.optimizedMonthlySpend).toBeCloseTo(
      expectedOptimized,
      2,
    );
    expect(analysis.headline.annualSavings).toBeCloseTo(
      analysis.headline.totalMonthlySavings * 12,
      2,
    );
  });
});
