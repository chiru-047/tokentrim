import {
  MODEL_CATALOG,
  getModelById,
  getSmallestModelForProvider,
} from "./models";
import type {
  CostAnalysisResult,
  LeverSavingsBreakdown,
  ModelAlternative,
  ModelPricingSpec,
  QualityRequirement,
  QualityTier,
  TaskType,
  WorkloadLineInput,
  WorkloadLineResult,
} from "./types";

const ONE_MILLION = 1_000_000;

/**
 * Steady-state prompt cache hit vs write/TTL-refresh distribution for repeated prefixes:
 * 90% cache read hits, 10% initial cache writes / TTL refreshes.
 */
export const CACHE_READ_HIT_RATIO = 0.9;
export const CACHE_WRITE_REFRESH_RATIO = 0.1;

/**
 * Share of real-time (non-batch) requests routed to the provider's smallest model
 * when staying on a higher-tier model for eligible conversational/RAG workloads.
 */
export const SMART_ROUTING_NON_BATCH_SHARE = 0.25;

/** Flat Meterline committed-capacity discount applied to remaining optimized list spend. */
export const METERLINE_COMMITTED_DISCOUNT_RATE = 0.2;

const SMART_ROUTING_ELIGIBLE_TASKS: ReadonlySet<TaskType> = new Set([
  "chat",
  "RAG/Q&A",
]);

function roundCurrency(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function clampUnitInterval(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value < 0 || value > 1) {
    throw new RangeError(`${fieldName} must be between 0 and 1 (got ${value}).`);
  }
  return value;
}

function validateNonNegative(value: number, fieldName: string): number {
  if (!Number.isFinite(value) || value < 0) {
    throw new RangeError(`${fieldName} must be a non-negative number (got ${value}).`);
  }
  return value;
}

/** Checks whether a model's task-specific tier satisfies the workload quality requirement. */
export function meetsQualityRequirement(
  tier: QualityTier,
  requirement: QualityRequirement,
): boolean {
  if (requirement === "must stay frontier") {
    return tier === "frontier";
  }
  if (requirement === "good enough is fine") {
    return tier === "frontier" || tier === "mid";
  }
  return true;
}

/** Computes raw unoptimized monthly list spend (USD) for a model and token volume. */
export function computeListMonthlySpend(
  model: ModelPricingSpec,
  totalInputTokens: number,
  totalOutputTokens: number,
): number {
  return (
    (totalInputTokens * model.inputPricePer1M +
      totalOutputTokens * model.outputPricePer1M) /
    ONE_MILLION
  );
}

interface CachingBreakdown {
  cachingSavings: number;
  cachedPrefixSpend: number;
  uncachedInputSpend: number;
  outputSpend: number;
}

/**
 * Computes prompt-caching savings and post-cache spend buckets on a single model.
 * Non-cached input and output tokens remain cleanly separated so Batch Pricing never
 * double-discounts cached input tokens.
 */
function computePostCacheBuckets(
  model: ModelPricingSpec,
  totalInputTokens: number,
  totalOutputTokens: number,
  repeatedPrefixShare: number,
): CachingBreakdown {
  const outputSpend = (totalOutputTokens * model.outputPricePer1M) / ONE_MILLION;

  if (!model.supportsPromptCaching || repeatedPrefixShare === 0) {
    return {
      cachingSavings: 0,
      cachedPrefixSpend: 0,
      uncachedInputSpend:
        (totalInputTokens * model.inputPricePer1M) / ONE_MILLION,
      outputSpend,
    };
  }

  const cachedPrefixTokens = totalInputTokens * repeatedPrefixShare;
  const uncachedInputTokens = totalInputTokens * (1 - repeatedPrefixShare);

  const baselinePrefixSpend =
    (cachedPrefixTokens * model.inputPricePer1M) / ONE_MILLION;
  const effectiveCachePricePer1M =
    CACHE_READ_HIT_RATIO * model.cacheReadPricePer1M +
    CACHE_WRITE_REFRESH_RATIO * model.cacheWritePricePer1M;
  const actualCachedPrefixSpend =
    (cachedPrefixTokens * effectiveCachePricePer1M) / ONE_MILLION;

  const cachingSavings = Math.max(
    0,
    baselinePrefixSpend - actualCachedPrefixSpend,
  );
  const cachedPrefixSpend = baselinePrefixSpend - cachingSavings;
  const uncachedInputSpend =
    (uncachedInputTokens * model.inputPricePer1M) / ONE_MILLION;

  return {
    cachingSavings,
    cachedPrefixSpend,
    uncachedInputSpend,
    outputSpend,
  };
}

function selectRecommendedModel(
  currentModel: ModelPricingSpec,
  totalInputTokens: number,
  totalOutputTokens: number,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
): ModelPricingSpec {
  const currentCost = computeListMonthlySpend(
    currentModel,
    totalInputTokens,
    totalOutputTokens,
  );

  const qualifying = MODEL_CATALOG.filter((candidate) =>
    meetsQualityRequirement(candidate.taskTiers[taskType], qualityRequirement),
  );

  if (qualifying.length === 0) {
    return currentModel;
  }

  let cheapest = qualifying[0];
  let cheapestCost = computeListMonthlySpend(
    cheapest,
    totalInputTokens,
    totalOutputTokens,
  );

  for (const candidate of qualifying.slice(1)) {
    const candidateCost = computeListMonthlySpend(
      candidate,
      totalInputTokens,
      totalOutputTokens,
    );
    if (
      candidateCost < cheapestCost ||
      (candidateCost === cheapestCost && candidate.id === currentModel.id)
    ) {
      cheapest = candidate;
      cheapestCost = candidateCost;
    }
  }

  // Keep the current model if it already meets the quality bar and no candidate is strictly cheaper.
  const currentMeetsBar = meetsQualityRequirement(
    currentModel.taskTiers[taskType],
    qualityRequirement,
  );
  if (currentMeetsBar && currentCost <= cheapestCost) {
    return currentModel;
  }

  // Never "downgrade" onto a model that costs more than the current model.
  if (cheapestCost >= currentCost) {
    return currentModel;
  }

  return cheapest;
}

function buildLineReason(
  currentModel: ModelPricingSpec,
  recommendedModel: ModelPricingSpec,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  leverSavings: LeverSavingsBreakdown,
  smartRoutedTo: ModelPricingSpec | null,
): string {
  const switched = recommendedModel.id !== currentModel.id;
  const activeLevers: string[] = [];
  if (leverSavings.promptCaching > 0) activeLevers.push("prompt caching");
  if (leverSavings.batchPricing > 0) activeLevers.push("batch pricing");
  if (smartRoutedTo) {
    activeLevers.push(`25% non-batch routing to ${smartRoutedTo.displayName}`);
  }
  activeLevers.push("20% Meterline committed capacity");

  if (switched) {
    return `Switch from ${currentModel.displayName} to ${recommendedModel.displayName} (${recommendedModel.taskTiers[taskType]} tier for ${taskType} under "${qualityRequirement}") and combine ${activeLevers.join(", ")}.`;
  }

  return `Keep ${currentModel.displayName} (${recommendedModel.taskTiers[taskType]} tier for ${taskType} under "${qualityRequirement}") and apply ${activeLevers.join(", ")}.`;
}

function buildAlternatives(
  recommendedModel: ModelPricingSpec,
  currentModel: ModelPricingSpec,
  totalInputTokens: number,
  totalOutputTokens: number,
  taskType: TaskType,
  qualityRequirement: QualityRequirement,
  repeatedPrefixShare: number,
  batchShare: number,
): ModelAlternative[] {
  const scored = MODEL_CATALOG.filter(
    (model) => model.id !== recommendedModel.id,
  ).map((model) => {
    const tier = model.taskTiers[taskType];
    const meetsBar = meetsQualityRequirement(tier, qualityRequirement);
    const cacheBuckets = computePostCacheBuckets(
      model,
      totalInputTokens,
      totalOutputTokens,
      repeatedPrefixShare,
    );
    const nonCached = cacheBuckets.uncachedInputSpend + cacheBuckets.outputSpend;
    const batchDiscount = nonCached * batchShare * model.batchDiscountRate;
    const postBatch =
      cacheBuckets.cachedPrefixSpend + nonCached - batchDiscount;
    const committedMonthlyPrice =
      postBatch * (1 - METERLINE_COMMITTED_DISCOUNT_RATE);

    let tradeOff: string;
    if (!meetsBar) {
      tradeOff = `Below "${qualityRequirement}" bar (${tier} tier on ${taskType}); higher accuracy risk.`;
    } else if (model.id === currentModel.id) {
      tradeOff = `Your current baseline model (${tier} tier on ${taskType}); higher token rates.`;
    } else if (model.batchDiscountRate === 0 && batchShare > 0) {
      tradeOff = `${tier} tier on ${taskType}; no 50% Batch API discount on peak rates.`;
    } else if (!model.supportsPromptCaching && repeatedPrefixShare > 0) {
      tradeOff = `${tier} tier on ${taskType}; no prompt caching discount on repeated prefixes.`;
    } else {
      tradeOff = `${tier} tier on ${taskType}; ${model.provider} alternative with full quality fit.`;
    }

    return {
      provider: model.provider,
      modelId: model.id,
      displayName: model.displayName,
      monthlyPrice: roundCurrency(committedMonthlyPrice),
      qualityTier: tier,
      meetsQualityRequirement: meetsBar,
      tradeOff,
    };
  });

  scored.sort((a, b) => {
    if (a.meetsQualityRequirement !== b.meetsQualityRequirement) {
      return a.meetsQualityRequirement ? -1 : 1;
    }
    return a.monthlyPrice - b.monthlyPrice;
  });

  return scored.slice(0, 3);
}

/**
 * Calculates deterministic monthly spend, annual savings, per-lever breakdown,
 * and model alternatives for a single workload line without any double-counting.
 */
export function calculateWorkloadLine(
  input: WorkloadLineInput,
  index = 0,
): WorkloadLineResult {
  const requestsPerMonth = validateNonNegative(
    input.requestsPerMonth,
    "requestsPerMonth",
  );
  const avgInputTokens = validateNonNegative(
    input.avgInputTokens,
    "avgInputTokens",
  );
  const avgOutputTokens = validateNonNegative(
    input.avgOutputTokens,
    "avgOutputTokens",
  );
  const repeatedPrefixShare = clampUnitInterval(
    input.repeatedPrefixShare,
    "repeatedPrefixShare",
  );
  const batchShare = clampUnitInterval(input.batchShare, "batchShare");

  const currentModel = getModelById(input.modelId, input.provider);
  const totalInputTokens = requestsPerMonth * avgInputTokens;
  const totalOutputTokens = requestsPerMonth * avgOutputTokens;

  // Baseline unoptimized spend on current model
  const currentMonthlySpend = computeListMonthlySpend(
    currentModel,
    totalInputTokens,
    totalOutputTokens,
  );

  // Lever 1: Model Downgrade
  const recommendedModel = selectRecommendedModel(
    currentModel,
    totalInputTokens,
    totalOutputTokens,
    input.taskType,
    input.qualityRequirement,
  );
  const recommendedListSpend = computeListMonthlySpend(
    recommendedModel,
    totalInputTokens,
    totalOutputTokens,
  );
  const downgradeSavings = Math.max(
    0,
    currentMonthlySpend - recommendedListSpend,
  );
  const postDowngradeSpend = currentMonthlySpend - downgradeSavings;

  // Lever 2: Prompt Caching (applied strictly to the recommended model)
  const postCache = computePostCacheBuckets(
    recommendedModel,
    totalInputTokens,
    totalOutputTokens,
    repeatedPrefixShare,
  );
  const cachingSavings = postCache.cachingSavings;
  const postCacheSpend = postDowngradeSpend - cachingSavings;

  // Lever 3: Batch Pricing (applied strictly to non-cached spend on the recommended model)
  const nonCachedSpend = postCache.uncachedInputSpend + postCache.outputSpend;
  const batchSavings =
    nonCachedSpend * batchShare * recommendedModel.batchDiscountRate;
  const postBatchSpend = postCacheSpend - batchSavings;

  // Lever 4: Smart Routing (25% of non-batch requests to provider's smallest model
  // when staying on a higher-tier model for eligible conversational/RAG workloads)
  let smartRoutingSavings = 0;
  let smartRoutedTo: ModelPricingSpec | null = null;
  const recommendedTier = recommendedModel.taskTiers[input.taskType];
  const providerSmallest = getSmallestModelForProvider(
    recommendedModel.provider,
    avgInputTokens,
    avgOutputTokens,
  );

  const isHigherTier =
    recommendedTier === "frontier" || recommendedTier === "mid";
  const canSmartRoute =
    isHigherTier &&
    SMART_ROUTING_ELIGIBLE_TASKS.has(input.taskType) &&
    providerSmallest.id !== recommendedModel.id &&
    batchShare < 1;

  if (canSmartRoute) {
    const smallestPostCache = computePostCacheBuckets(
      providerSmallest,
      totalInputTokens,
      totalOutputTokens,
      repeatedPrefixShare,
    );
    const smallestPostCacheSpend =
      smallestPostCache.cachedPrefixSpend +
      smallestPostCache.uncachedInputSpend +
      smallestPostCache.outputSpend;

    const routedNonBatchFraction =
      (1 - batchShare) * SMART_ROUTING_NON_BATCH_SHARE;
    const candidateRoutingSavings =
      (postCacheSpend - smallestPostCacheSpend) * routedNonBatchFraction;

    if (candidateRoutingSavings > 0) {
      smartRoutingSavings = candidateRoutingSavings;
      smartRoutedTo = providerSmallest;
    }
  }
  const postRoutingSpend = postBatchSpend - smartRoutingSavings;

  // Lever 5: Meterline Committed Capacity (flat 20% off remaining optimized list spend)
  const committedCapacitySavings =
    postRoutingSpend * METERLINE_COMMITTED_DISCOUNT_RATE;
  const optimizedMonthlySpend = postRoutingSpend - committedCapacitySavings;

  const totalMonthlySavings = currentMonthlySpend - optimizedMonthlySpend;
  const annualSavings = totalMonthlySavings * 12;
  const savingsPercent =
    currentMonthlySpend > 0
      ? (totalMonthlySavings / currentMonthlySpend) * 100
      : 0;

  const leverSavings: LeverSavingsBreakdown = {
    modelDowngrade: roundCurrency(downgradeSavings),
    promptCaching: roundCurrency(cachingSavings),
    batchPricing: roundCurrency(batchSavings),
    smartRouting: roundCurrency(smartRoutingSavings),
    committedCapacity: roundCurrency(committedCapacitySavings),
  };

  // Reconcile rounded headline totals from unrounded exact values
  const roundedCurrent = roundCurrency(currentMonthlySpend);
  const roundedOptimized = roundCurrency(optimizedMonthlySpend);
  const roundedSavings = roundCurrency(totalMonthlySavings);

  return {
    id: input.id ?? `line-${index + 1}`,
    name: input.name?.trim() || `${currentModel.displayName} (${input.taskType})`,
    taskType: input.taskType,
    qualityRequirement: input.qualityRequirement,
    currentModel: {
      provider: currentModel.provider,
      modelId: currentModel.id,
      displayName: currentModel.displayName,
      qualityTier: currentModel.taskTiers[input.taskType],
    },
    recommendedModel: {
      provider: recommendedModel.provider,
      modelId: recommendedModel.id,
      displayName: recommendedModel.displayName,
      qualityTier: recommendedTier,
    },
    smartRoutedToModel: smartRoutedTo
      ? {
          provider: smartRoutedTo.provider,
          modelId: smartRoutedTo.id,
          displayName: smartRoutedTo.displayName,
        }
      : null,
    currentMonthlySpend: roundedCurrent,
    optimizedMonthlySpend: roundedOptimized,
    totalMonthlySavings: roundedSavings,
    annualSavings: roundCurrency(annualSavings),
    savingsPercent: Math.round(savingsPercent * 10) / 10,
    leverSavings,
    reason: buildLineReason(
      currentModel,
      recommendedModel,
      input.taskType,
      input.qualityRequirement,
      leverSavings,
      smartRoutedTo,
    ),
    alternatives: buildAlternatives(
      recommendedModel,
      currentModel,
      totalInputTokens,
      totalOutputTokens,
      input.taskType,
      input.qualityRequirement,
      repeatedPrefixShare,
      batchShare,
    ),
  };
}

/**
 * Aggregates deterministic cost calculations across all workload lines.
 */
export function calculateWorkloadCost(
  lines: readonly WorkloadLineInput[],
): CostAnalysisResult {
  const lineResults = lines.map((line, idx) =>
    calculateWorkloadLine(line, idx),
  );

  const currentMonthlySpend = roundCurrency(
    lineResults.reduce((sum, line) => sum + line.currentMonthlySpend, 0),
  );
  const optimizedMonthlySpend = roundCurrency(
    lineResults.reduce((sum, line) => sum + line.optimizedMonthlySpend, 0),
  );
  const totalMonthlySavings = roundCurrency(
    currentMonthlySpend - optimizedMonthlySpend,
  );
  const annualSavings = roundCurrency(totalMonthlySavings * 12);
  const savingsPercent =
    currentMonthlySpend > 0
      ? Math.round((totalMonthlySavings / currentMonthlySpend) * 1000) / 10
      : 0;

  const leverSavings: LeverSavingsBreakdown = {
    modelDowngrade: roundCurrency(
      lineResults.reduce((s, l) => s + l.leverSavings.modelDowngrade, 0),
    ),
    promptCaching: roundCurrency(
      lineResults.reduce((s, l) => s + l.leverSavings.promptCaching, 0),
    ),
    batchPricing: roundCurrency(
      lineResults.reduce((s, l) => s + l.leverSavings.batchPricing, 0),
    ),
    smartRouting: roundCurrency(
      lineResults.reduce((s, l) => s + l.leverSavings.smartRouting, 0),
    ),
    committedCapacity: roundCurrency(
      lineResults.reduce((s, l) => s + l.leverSavings.committedCapacity, 0),
    ),
  };

  return {
    headline: {
      currentMonthlySpend,
      optimizedMonthlySpend,
      totalMonthlySavings,
      annualSavings,
      savingsPercent,
    },
    leverSavings,
    lines: lineResults,
  };
}
