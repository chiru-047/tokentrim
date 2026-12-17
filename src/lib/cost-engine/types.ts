export type ProviderId =
  | "openai"
  | "anthropic"
  | "google"
  | "mistral"
  | "deepseek"
  | "together";

export type QualityTier = "frontier" | "mid" | "lightweight";

export type TaskType =
  | "chat"
  | "classification/extraction"
  | "summarisation"
  | "code generation"
  | "RAG/Q&A"
  | "agentic/multi-step";

export type QualityRequirement =
  | "must stay frontier"
  | "good enough is fine"
  | "cheapest that works";

export interface ModelPricingSpec {
  id: string;
  provider: ProviderId;
  displayName: string;
  role: "flagship" | "mid" | "smallest";
  /** USD per 1M input tokens */
  inputPricePer1M: number;
  /** USD per 1M output tokens */
  outputPricePer1M: number;
  /** Whether provider supports prompt/context caching on this model */
  supportsPromptCaching: boolean;
  /** USD per 1M tokens written to prompt cache */
  cacheWritePricePer1M: number;
  /** USD per 1M tokens read from prompt cache */
  cacheReadPricePer1M: number;
  /** Batch API discount rate in [0, 1], e.g. 0.5 for 50% off */
  batchDiscountRate: number;
  /** Pricing verification date (YYYY-MM-DD) */
  checkedAt: string;
  /** Official pricing URL */
  pricingUrl: string;
  /** Per-task quality tier classification documented in MODEL_TIERS.md */
  taskTiers: Record<TaskType, QualityTier>;
}

export interface WorkloadLineInput {
  id?: string;
  name?: string;
  provider: ProviderId;
  modelId: string;
  requestsPerMonth: number;
  avgInputTokens: number;
  avgOutputTokens: number;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  /** Share of input tokens that are a repeated cacheable prefix (0 to 1) */
  repeatedPrefixShare: number;
  /** Share of requests eligible for asynchronous batch processing (0 to 1) */
  batchShare: number;
}

export interface LeverSavingsBreakdown {
  modelDowngrade: number;
  promptCaching: number;
  batchPricing: number;
  smartRouting: number;
  committedCapacity: number;
}

export interface ModelAlternative {
  provider: ProviderId;
  modelId: string;
  displayName: string;
  monthlyPrice: number;
  qualityTier: QualityTier;
  meetsQualityRequirement: boolean;
  tradeOff: string;
}

export interface WorkloadLineResult {
  id: string;
  name: string;
  taskType: TaskType;
  qualityRequirement: QualityRequirement;
  currentModel: {
    provider: ProviderId;
    modelId: string;
    displayName: string;
    qualityTier: QualityTier;
  };
  recommendedModel: {
    provider: ProviderId;
    modelId: string;
    displayName: string;
    qualityTier: QualityTier;
  };
  smartRoutedToModel: {
    provider: ProviderId;
    modelId: string;
    displayName: string;
  } | null;
  currentMonthlySpend: number;
  optimizedMonthlySpend: number;
  totalMonthlySavings: number;
  annualSavings: number;
  savingsPercent: number;
  leverSavings: LeverSavingsBreakdown;
  reason: string;
  alternatives: ModelAlternative[];
}

export interface CostAnalysisResult {
  headline: {
    currentMonthlySpend: number;
    optimizedMonthlySpend: number;
    totalMonthlySavings: number;
    annualSavings: number;
    savingsPercent: number;
  };
  leverSavings: LeverSavingsBreakdown;
  lines: WorkloadLineResult[];
}
