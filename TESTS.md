# TokenTrim Test Suite (`TESTS.md`)

All automated tests run on **Vitest (`v5.1.2`)** configured in [`vitest.config.ts`](vitest.config.ts) with `jsdom` environment and `@/*` path resolution.

## Commands

```bash
npm test                                                      # Run full test suite (27 tests across 5 files)
npx vitest run src/lib/cost-engine/__tests__/calculator.test.ts  # Cost engine suite only
npx vitest run src/lib/intake/__tests__/schema.test.ts           # LLM intake & guardrail suite only
npm run lint && npx next typegen && npx tsc --noEmit && npm run build
```

---

## Test Inventory (5 Files, 27 Tests)

### 1. Deterministic Cost Engine (`src/lib/cost-engine/__tests__/calculator.test.ts` — 10 tests)
Covers all 5 sequential levers, quality-tier selection, edge cases, and non-double-counting proof:
1. `contains 18+ verified models across all 6 required providers` — asserts `MODEL_CATALOG.length >= 18` (20 active models) across `openai`, `anthropic`, `google`, `mistral`, `deepseek`, and `together`.
2. `computes exact baseline list token math` — verifies `computeListMonthlySpend` on `gpt-5.4` (`2B` input + `500M` output = `$12,500`).
3. `selects quality-tier downgrades cleanly across task types and quality requirements` — validates `must stay frontier`, `good enough is fine`, and `cheapest that works` across `agentic/multi-step`, `classification/extraction`, and `summarisation`.
4. `applies prompt caching math accurately using write and read cache rates` — validates the 90% read / 10% write cache formula on `gpt-5` (`$810` caching savings, `$1,152` final spend).
5. `applies batch pricing only to non-cached spend and respects zero-batch providers` — confirms 50% batch discount on `ministral-3b-latest` and `$0` batch discount on `deepseek-v4-pro` peak rates.
6. `applies smart routing on 25% of non-batch requests for eligible higher-tier tasks` — verifies `(1 - batchShare) * 0.25` routing savings to `deepseek-flash` on `chat`.
7. `does not enable smart routing on code generation or agentic/multi-step tasks` — ensures safety guardrail blocks lightweight routing on `code generation`.
8. `handles already-optimal and zero-volume workloads without spurious savings` — verifies `$0` spurious optimization savings on `ministral-3b-latest` and `$0` totals at `0` requests.
9. `never double-counts: applies caching and batch only to the downgraded model's price and non-cached spend` — proves sequential accounting identity (`$8,000 - $7,800 downgrade - $39.25 caching - $37.50 batch - $24.65 committed = $98.60`) on `claude-opus-5-5 -> claude-haiku-5-5`.
10. `aggregates multi-line workloads, annual savings, and top 3 alternatives accurately` — verifies headline aggregation, `12x` annual savings, and 3 alternatives per line.

### 2. LLM Intake Schema & Guardrails (`src/lib/intake/__tests__/schema.test.ts` — 6 tests)
1. `parses valid multi-line structured LLM output cleanly with inferredFields` — validates multi-line JSON parsing and `inferredFields` / `fieldAssumptions` preservation.
2. `rejects hallucinated/unknown modelId or mismatched provider` — confirms `gpt-99-ultra-max` and cross-provider `openai` + `claude-opus-5-5` fail `IntakeExtractionSchema.safeParse`.
3. `rejects out-of-range numeric values (negative requests, batchShare > 1, avgInputTokens > max)` — confirms strict numeric bounds.
4. `handles malformed JSON and missing required fields with structured validation failure` — verifies `parseIntakeJsonOutput` returns structured fallback messages instead of throwing.
5. `enforces 1,500-char prompt limit, per-IP rate limit, and $4.50 hard daily spend cap` — exercises `POST /api/intake` HTTP 400 rejection, 11th-request IP rate limit (`Retry-After > 0`), and `reserveDailySpend` / `reconcileDailySpend`.
6. `blocks /api/intake with HTTP 429 daily_cap_reached before calling upstream LLM` — stubs `GEMINI_API_KEY`, exhausts the `$4.50` cap, and asserts `fetch` is never called.

### 3. Leads, Reports, Email & Atomic RPC (`src/lib/leads/__tests__/leads.test.ts` — 6 tests)
1. `classifies savings tiers accurately across <$50, $50-$1000, and >$1000/month`
2. `validates lead payloads with Zod and rejects malformed emails or oversized fields`
3. `ignores spoofed client totals in POST /api/reports and persists deterministic server math`
4. `escapes HTML in Resend emails and degrades gracefully when RESEND_API_KEY is unset`
5. `enforces per-IP rate limiting (HTTP 429 + Retry-After) on /api/reports and /api/leads`
6. `uses atomic Supabase RPCs for durable daily spend and falls back cleanly on RPC error`

### 4. Public Report Privacy & OG Metadata (`src/lib/reports/__tests__/public-report.test.ts` — 4 tests)
1. `strips accidental PII keys while preserving models, volumes, levers, and savings`
2. `rejects path traversal and malformed slugs before hitting the database`
3. `formats OG metadata dollar strings accurately and handles <$50/mo lean stacks cleanly`
4. `resolves missing report lookups cleanly to null`

### 5. Smoke Test (`src/lib/__tests__/smoke.test.ts` — 1 test)
1. `runs Vitest with TypeScript support`
