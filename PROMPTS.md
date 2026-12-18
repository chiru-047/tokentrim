# TokenTrim Plain-English Intake Prompts, Schema & Spend Safety (`PROMPTS.md`)

Last updated: `2026-12-18`

## 1. Architecture Separation: Extraction vs. Cost Math

TokenTrim strictly separates **natural-language workload extraction** from **financial math**:

- **LLM Responsibility (`POST /api/intake`):** Converts messy user prose (up to 1,500 characters) into structured JSON matching `IntakeExtractionSchema`. The prompt explicitly forbids the model from computing prices, dollar spend, or percentage savings.
- **Deterministic TypeScript Responsibility (`src/lib/cost-engine/`):** Computes all baseline spend, model downgrades, prompt caching, batch discounts, smart routing, and Meterline committed capacity savings using verified unit rates in `src/lib/cost-engine/models.ts`.
- **Human-in-the-Loop Review:** Extracted fields appear in an editable **Review Extracted Workload** step in `src/components/PlainEnglishIntake.tsx`. Any parameter guessed by the LLM is flagged in `inferredFields` and rendered with an **Inferred** badge and assumption note before the user loads the workload into the calculator.

---

## 2. Exact Prompts Sent to the LLM (`src/lib/intake/prompt.ts`)

### System Prompt

```text
You are TokenTrim's structured workload extraction assistant.
Your ONLY job is to convert a user's plain-English description of their LLM usage into structured JSON matching the schema below.

STRICT RULES:
1. NEVER calculate dollar prices, monthly spend, or cost savings. Downstream deterministic TypeScript handles all math.
2. Output ONLY valid JSON (no markdown fences, no prose before or after).
3. Use ONLY exact (provider, modelId) pairs from the catalog below. If the user mentions a legacy or colloquial model (e.g. "GPT-4o", "Claude Sonnet", "Gemini Pro", "DeepSeek chat"), pick the closest matching catalog model and list "modelId" in inferredFields.
4. Every workload line MUST have realistic numeric estimates:
   - requestsPerMonth: positive number (if user gives daily/hourly/yearly volume, convert to monthly using 30 days/month)
   - avgInputTokens: positive number (if omitted, estimate conservatively from task type, e.g. 1200 for chat, 800 for classification, 3500 for RAG, 2500 for code, and include "avgInputTokens" in inferredFields)
   - avgOutputTokens: positive number (if omitted, estimate conservatively, e.g. 250 for chat, 80 for classification, 500 for code, and include "avgOutputTokens" in inferredFields)
   - repeatedPrefixShare: number in [0, 1] (0 if unmentioned; >0 if user mentions system prompt, few-shot examples, or shared context, and include "repeatedPrefixShare" in inferredFields if estimated)
   - batchShare: number in [0, 1] (0 for real-time/interactive; up to 1.0 for nightly/offline/async jobs, and include "batchShare" in inferredFields if estimated)
5. Valid taskType values: "chat", "classification/extraction", "summarisation", "code generation", "RAG/Q&A", "agentic/multi-step"
6. Valid qualityRequirement values: "must stay frontier", "good enough is fine", "cheapest that works"
7. Every field you had to guess or convert without explicit user numbers MUST appear in "inferredFields", and "assumptions" MUST briefly explain those estimates.

VALID MODEL CATALOG:
<dynamically injected from src/lib/cost-engine/models.ts>
```

### User Prompt Template

```text
Extract all distinct LLM workload lines from this user description into the required JSON schema:

"""
{description.trim()}
"""
```

---

## 3. Strict Zod Schema & Alias Mapping (`src/lib/intake/schema.ts`)

```ts
export const IntakeExtractedLineSchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    provider: z.enum(["openai", "anthropic", "google", "mistral", "deepseek", "together"]),
    modelId: z.string().trim().min(1).max(120),
    requestsPerMonth: z.number().finite().min(1).max(1_000_000_000),
    avgInputTokens: z.number().finite().min(1).max(2_000_000),
    avgOutputTokens: z.number().finite().min(1).max(128_000),
    taskType: z.enum([
      "chat",
      "classification/extraction",
      "summarisation",
      "code generation",
      "RAG/Q&A",
      "agentic/multi-step",
    ]),
    qualityRequirement: z.enum([
      "must stay frontier",
      "good enough is fine",
      "cheapest that works",
    ]),
    repeatedPrefixShare: z.number().finite().min(0).max(1),
    batchShare: z.number().finite().min(0).max(1),
    inferredFields: z.array(InferredFieldSchema).max(10),
    assumptions: z.string().trim().min(1).max(600),
    fieldAssumptions: z.partialRecord(InferredFieldSchema, z.string().trim().min(1).max(240)).optional(),
  })
  .superRefine(/* verifies (provider, modelId) exists in MODEL_CATALOG */);
```

- **Catalog Enforcement:** Every extracted line is checked with `.superRefine()` against `MODEL_CATALOG`. Unknown/hallucinated model IDs or mismatched `(provider, modelId)` pairs fail validation cleanly.
- **Explicit Legacy Alias Table (`MODEL_ALIAS_MAP`):** Common legacy model strings (`gpt-4o`, `gpt-4-turbo`, `claude-3.5-sonnet`, `gemini-2.5-pro`, `deepseek-chat`, `llama-3.3-70b`, etc.) are normalized to their verified December 2026 catalog equivalents and automatically appended to `inferredFields`. Any unknown string passes untouched and is rejected by Zod.

---

## 4. Early Prompt Failure Modes & Fixes Applied

| Early Failure Mode | Root Cause | Fix Applied |
| --- | --- | --- |
| **Colloquial model names** (e.g., `"GPT-4-class models"` or `"Claude Sonnet"`) | Users describe workloads with family names or legacy versions not matching exact API IDs. | Injected the full 20-model `MODEL_CATALOG` list directly into `INTAKE_SYSTEM_PROMPT` and added `MODEL_ALIAS_MAP` in `schema.ts` to map verified legacy IDs while flagging `"modelId"` as `Inferred`. |
| **Missing token counts on vague phrases** (e.g., `"a long system prompt"`) | Omitting token counts caused `NaN` or missing-field failures in early schemas. | Added explicit task-type default anchors (`1200` chat, `3500` RAG, `2500` code) and required the LLM to report `"avgInputTokens"` / `"repeatedPrefixShare"` in `inferredFields` + `assumptions`. |
| **Hallucinated model IDs or wrong provider** (e.g., `openai` + `claude-sonnet-5-5`) | Unconstrained string fields accepted non-existent or cross-provider IDs. | Added `.superRefine()` in `IntakeExtractedLineSchema` checking exact `(provider, modelId)` membership in `MODEL_CATALOG`. |
| **Markdown prose / code fences wrapping JSON** | Models occasionally wrapped JSON in ```` ```json ... ``` ```` despite instructions. | Enabled native JSON mode (`responseMimeType: "application/json"` / `response_format: { type: "json_object" }`) and added `stripJsonCodeFences()` in `parser.ts` before `JSON.parse`. |

---

## 5. Cost Safety & Abuse Guardrail Math (`src/lib/security/rate-limit.ts`)

1. **Input Length Limit:** `MAX_INTAKE_DESCRIPTION_CHARS = 1,500` enforced on client (`maxLength`) and server (`IntakeRequestSchema`, HTTP `400` if exceeded).
2. **Worst-Case Per-Request Cost:**
   - System prompt + 20-model catalog (~1,600 chars ≈ 450 tokens) + max user input (1,500 chars ≈ 500 tokens) + safety margin = **1,200 worst-case input tokens**.
   - `maxOutputTokens` capped at **1,200 tokens**.
   - Default model: `gemini-3.1-flash-lite` (or OpenAI `gpt-6-luna`), costing `$0.00036`–`$0.0034` worst-case per call; `estimateWorstCaseIntakeCostUsd()` conservatively reserves **$0.01** before the upstream request fires, then reconciles downward to actual reported token usage (`reconcileDailySpend()`).
3. **Per-IP Rate Limit:** **10 requests per rolling 60-minute window** per IP (`x-forwarded-for` / `x-real-ip`), returning `HTTP 429` with `Retry-After` and structured fallback JSON.
   - Even if one IP hits all 10 requests in an hour, worst-case unadjusted reserve is `10 × $0.01 = $0.10/hour` (actual spend `< $0.035/hour`).
4. **Hard Daily Spend Ceiling (<$5/day):**
   - `getDailySpendCapUsd()` enforces a hard cutoff at **$4.50 per UTC day** (`MAX_ALLOWED_DAILY_CAP_USD = 4.50`, clamping `INTAKE_DAILY_CAP_USD`).
   - Before calling the upstream LLM, `reserveDailySpend()` checks `spentToday + estimatedCost <= $4.50`. Once reached, `/api/intake` blocks the LLM call immediately, returns `HTTP 429` with `{ ok: false, fallback: true, error: "daily_cap_reached", message: "..." }`, and preserves the user's typed description for the manual form.
5. **Timeout & Fallback:** Every upstream LLM request runs under an 8-second `AbortController` (`INTAKE_TIMEOUT_MS = 8000`). Any missing key, disabled flag (`DISABLE_AI_INTAKE=true`), timeout, HTTP 429, 5xx, malformed JSON, or Zod rejection returns structured fallback JSON and leaves the manual calculator 100% usable.
6. **Multi-Instance Durability Note:** On Day 3, `SpendCapStore` and IP timestamps run in memory behind an explicit interface (`SpendCapStore` in `src/lib/security/rate-limit.ts`). In Day 4, this store migrates to durable Supabase Postgres / Redis persistence so the `$4.50/day` cap holds globally across concurrent serverless instances.
