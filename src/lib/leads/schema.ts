import { z } from "zod";
import { MODEL_CATALOG } from "@/lib/cost-engine";
import type { ProviderId } from "@/lib/cost-engine";
import {
  ProviderSchema,
  QualityRequirementSchema,
  TaskTypeSchema,
} from "@/lib/intake/schema";

export const MAX_WORKLOAD_LINES = 20;
export const MAX_REPORT_PAYLOAD_BYTES = 64 * 1024;

export const MONTHLY_SPEND_BANDS = [
  "<$500/mo",
  "$500–$2k/mo",
  "$2k–$10k/mo",
  "$10k–$50k/mo",
  "$50k+/mo",
] as const;

export type MonthlySpendBand = (typeof MONTHLY_SPEND_BANDS)[number];

const VALID_MODELS_BY_PROVIDER = new Map<ProviderId, Set<string>>();
for (const model of MODEL_CATALOG) {
  const existing = VALID_MODELS_BY_PROVIDER.get(model.provider) ?? new Set();
  existing.add(model.id);
  VALID_MODELS_BY_PROVIDER.set(model.provider, existing);
}

export const WorkloadLineInputSchema = z
  .object({
    id: z.string().trim().max(80).optional(),
    name: z.string().trim().max(120).optional(),
    provider: ProviderSchema,
    modelId: z.string().trim().min(1).max(120),
    requestsPerMonth: z.number().finite().min(0).max(1_000_000_000),
    avgInputTokens: z.number().finite().min(1).max(2_000_000),
    avgOutputTokens: z.number().finite().min(1).max(128_000),
    taskType: TaskTypeSchema,
    qualityRequirement: QualityRequirementSchema,
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchShare: z.number().finite().min(0).max(1),
  })
  .superRefine((line, ctx) => {
    const valid = VALID_MODELS_BY_PROVIDER.get(line.provider);
    if (!valid || !valid.has(line.modelId)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["modelId"],
        message: `Model "${line.modelId}" is not valid for provider "${line.provider}".`,
      });
    }
  });

export const CreateReportRequestSchema = z.object({
  lines: z.array(WorkloadLineInputSchema).min(1).max(MAX_WORKLOAD_LINES),
});

export const CreateLeadRequestSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Please enter a valid email address.")
      .max(254, "Email must be 254 characters or fewer."),
    companyName: z
      .string()
      .trim()
      .max(120, "Company name must be 120 characters or fewer.")
      .optional()
      .or(z.literal("")),
    role: z
      .string()
      .trim()
      .max(120, "Role must be 120 characters or fewer.")
      .optional()
      .or(z.literal("")),
    monthlySpendBand: z.enum(MONTHLY_SPEND_BANDS).optional(),
    alertOnly: z.boolean().default(false),
    reportSlug: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9_-]{6,24}$/, "Invalid report slug.")
      .optional(),
    lines: z.array(WorkloadLineInputSchema).min(1).max(MAX_WORKLOAD_LINES).optional(),
  })
  .superRefine((val, ctx) => {
    if (!val.reportSlug && (!val.lines || val.lines.length === 0)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["lines"],
        message: "Either reportSlug or workload lines must be provided.",
      });
    }
  });

export type CreateReportRequest = z.infer<typeof CreateReportRequestSchema>;
export type CreateLeadRequest = z.infer<typeof CreateLeadRequestSchema>;
