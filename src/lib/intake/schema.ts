import { z } from "zod";
import { MODEL_CATALOG } from "@/lib/cost-engine";
import type { ProviderId, QualityRequirement, TaskType } from "@/lib/cost-engine";

export const MAX_INTAKE_DESCRIPTION_CHARS = 1500;
export const MAX_INTAKE_LINES = 8;

export const PROVIDER_VALUES = [
  "openai",
  "anthropic",
  "google",
  "mistral",
  "deepseek",
  "together",
] as const satisfies readonly ProviderId[];

export const TASK_TYPE_VALUES = [
  "chat",
  "classification/extraction",
  "summarisation",
  "code generation",
  "RAG/Q&A",
  "agentic/multi-step",
] as const satisfies readonly TaskType[];

export const QUALITY_REQUIREMENT_VALUES = [
  "must stay frontier",
  "good enough is fine",
  "cheapest that works",
] as const satisfies readonly QualityRequirement[];

export const INFERRED_FIELD_VALUES = [
  "name",
  "provider",
  "modelId",
  "requestsPerMonth",
  "avgInputTokens",
  "avgOutputTokens",
  "taskType",
  "qualityRequirement",
  "repeatedPrefixShare",
  "batchShare",
] as const;

export type InferredField = (typeof INFERRED_FIELD_VALUES)[number];

export const ProviderSchema = z.enum(PROVIDER_VALUES);
export const TaskTypeSchema = z.enum(TASK_TYPE_VALUES);
export const QualityRequirementSchema = z.enum(QUALITY_REQUIREMENT_VALUES);
export const InferredFieldSchema = z.enum(INFERRED_FIELD_VALUES);

/**
 * Explicit alias table mapping common legacy or colloquial model references
 * to verified entries in MODEL_CATALOG. Unknown or hallucinated names are NOT
 * mapped and are rejected by IntakeLineSchema.
 */
export const MODEL_ALIAS_MAP: Readonly<
  Record<string, { provider: ProviderId; modelId: string }>
> = {
  "gpt-4": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4o": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4-turbo": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4o-mini": { provider: "openai", modelId: "gpt-5.4-mini" },
  "gpt-4.1": { provider: "openai", modelId: "gpt-5.4" },
  "gpt-4.1-mini": { provider: "openai", modelId: "gpt-5.4-mini" },
  "gpt-4.1-nano": { provider: "openai", modelId: "gpt-5.4-nano" },
  "claude-3.5-sonnet": { provider: "anthropic", modelId: "claude-sonnet-5-5" },
  "claude-3-5-sonnet": { provider: "anthropic", modelId: "claude-sonnet-5-5" },
  "claude-3.7-sonnet": { provider: "anthropic", modelId: "claude-sonnet-5-5" },
  "claude-sonnet": { provider: "anthropic", modelId: "claude-sonnet-5-5" },
  "claude-opus": { provider: "anthropic", modelId: "claude-opus-5-5" },
  "claude-haiku": { provider: "anthropic", modelId: "claude-haiku-5-5" },
  "gemini-2.5-pro": { provider: "google", modelId: "gemini-3.1-pro-preview" },
  "gemini-pro": { provider: "google", modelId: "gemini-3.1-pro-preview" },
  "gemini-2.5-flash": { provider: "google", modelId: "gemini-3.8-flash" },
  "gemini-flash": { provider: "google", modelId: "gemini-3.8-flash" },
  "gemini-flash-lite": {
    provider: "google",
    modelId: "gemini-3.5-flash-lite",
  },
  "mistral-large": { provider: "mistral", modelId: "mistral-large-latest" },
  "mistral-small": { provider: "mistral", modelId: "mistral-small-latest" },
  "deepseek-chat": { provider: "deepseek", modelId: "deepseek-flash" },
  "deepseek-reasoner": { provider: "deepseek", modelId: "deepseek-v4-pro" },
  "llama-3.3-70b": {
    provider: "together",
    modelId: "meta-llama/Llama-3.3-70B-Instruct-Turbo",
  },
  "llama-3.1-8b": {
    provider: "together",
    modelId: "meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo",
  },
};

const VALID_MODELS_BY_PROVIDER = new Map<ProviderId, Set<string>>();
for (const model of MODEL_CATALOG) {
  const existing = VALID_MODELS_BY_PROVIDER.get(model.provider) ?? new Set();
  existing.add(model.id);
  VALID_MODELS_BY_PROVIDER.set(model.provider, existing);
}

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Please describe your LLM workload before submitting.")
    .max(
      MAX_INTAKE_DESCRIPTION_CHARS,
      `Description must be ${MAX_INTAKE_DESCRIPTION_CHARS} characters or fewer.`,
    ),
});

export const IntakeExtractedLineSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    provider: ProviderSchema,
    modelId: z.string().trim().min(1).max(120),
    requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
    avgInputTokens: z.number().finite().min(1).max(2_000_000),
    avgOutputTokens: z.number().finite().min(1).max(128_000),
    taskType: TaskTypeSchema,
    qualityRequirement: QualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchShare: z.number().finite().min(0).max(1),
    inferredFields: z.array(InferredFieldSchema).max(10),
    assumptions: z.string().trim().min(1).max(600),
    fieldAssumptions: z
      .partialRecord(InferredFieldSchema, z.string().trim().min(1).max(240))
      .optional(),
  })
  .superRefine((line, ctx) => {
    const validIds = VALID_MODELS_BY_PROVIDER.get(line.provider);
    if (!validIds || !validIds.has(line.modelId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Model "${line.modelId}" is not a valid catalog model for provider "${line.provider}".`,
      });
    }
  });

export const IntakeExtractionSchema = z.object({
  lines: z.array(IntakeExtractedLineSchema).min(1).max(MAX_INTAKE_LINES),
});

export type IntakeExtractedLine = z.infer<typeof IntakeExtractedLineSchema>;
export type IntakeExtraction = z.infer<typeof IntakeExtractionSchema>;

export type IntakeErrorCode =
  | "invalid_input"
  | "rate_limited"
  | "daily_cap_reached"
  | "ai_disabled"
  | "ai_unavailable"
  | "timeout"
  | "extraction_failed";

export type IntakeApiResponse =
  | {
      ok: true;
      mode: "llm";
      modelUsed: string;
      lines: IntakeExtractedLine[];
      remainingDailyBudgetUsd: number;
    }
  | {
      ok: false;
      fallback: true;
      error: IntakeErrorCode;
      message: string;
      retryAfterSeconds?: number;
    };

/**
 * Normalizes known legacy/colloquial model aliases before strict Zod validation.
 * Unknown or hallucinated model IDs pass through untouched so Zod rejects them.
 */
export function normalizeKnownModelAliases(raw: unknown): unknown {
  if (!raw || typeof raw !== "object") return raw;
  const record = raw as { lines?: unknown };
  if (!Array.isArray(record.lines)) return raw;

  return {
    ...record,
    lines: record.lines.map((item) => {
      if (!item || typeof item !== "object") return item;
      const line = item as Record<string, unknown>;
      if (typeof line.modelId !== "string") return item;

      const aliasKey = line.modelId.trim().toLowerCase();
      const mapped = MODEL_ALIAS_MAP[aliasKey];
      if (!mapped) return item;

      const inferred = Array.isArray(line.inferredFields)
        ? [...line.inferredFields]
        : [];
      if (!inferred.includes("modelId")) {
        inferred.push("modelId");
      }

      return {
        ...line,
        provider: mapped.provider,
        modelId: mapped.modelId,
        inferredFields: inferred,
      };
    }),
  };
}
