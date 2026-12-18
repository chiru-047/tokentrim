## Day 1
2026-12-16
**Hours worked:** 2
**Shipped today:** Scaffolded the TokenTrim Next.js (App Router, TypeScript, Tailwind CSS) project, installed core and test dependencies, configured Vitest with a starter smoke test, added GitHub Actions CI for lint/typecheck/test on push to `main`, created all required documentation placeholders, and built the accessible Day 1 landing shell in `src/app/page.tsx` with placeholder sections for Plain-English Intake and the Manual Workload Form.
**Learned:** Next.js 16 (`create-next-app@16.5.2`) uses typed `LayoutProps<"/">` in `src/app/layout.tsx` and Tailwind v4 `@theme inline` CSS tokens out of the box, requiring a careful check of generated project conventions before adding components.
**Stuck on:** Nothing blocking today; keeping Day 1 strictly scoped to project setup, CI, documentation placeholders, and the landing shell before implementing deterministic pricing math on Day 2.
**Tomorrow:** Document verified provider pricing and model tiers, then implement the deterministic TypeScript cost engine in `src/lib/cost-engine/` with unit tests.

## Day 2
2026-12-17
**Hours worked:** 3
**Shipped today:** Verified live December 2026 API pricing across 20 models from 6 providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Together AI) in `PRICING_SOURCES.md`; classified all 20 models across 6 task types in `MODEL_TIERS.md` backed by LMArena, SWE-bench, LiveCodeBench, and MMLU-Pro; implemented the 100% deterministic TypeScript cost engine (`types.ts`, `models.ts`, `calculator.ts`) with sequential non-double-counting levers (model downgrade, prompt caching, batch pricing on non-cached spend, 25% non-batch smart routing, and 20% Meterline committed capacity); and wrote 10 unit tests in `src/lib/cost-engine/__tests__/calculator.test.ts`.
**Learned:** Separating cached prefix spend from non-cached input/output spend cleanly prevents batch discounts and prompt caching from stacking invalidly, and Groq's transition of Llama models to Contact Sales makes Together AI the transparent serverless source for open-weight Llama pricing.
**Stuck on:** DeepSeek does not publish a separate 50% Batch API tier (using a 50% Off-Peak window instead), so we explicitly set `batchDiscountRate: 0` on conservative Peak rates in `models.ts` and documented the Off-Peak schedule in `PRICING_SOURCES.md`.
**Tomorrow:** Build the interactive Manual Workload Form and results dashboard (charts + per-lever breakdown), plus Plain-English Intake (`/api/intake`) with Zod validation, IP rate limiting, daily spend cap, and manual-form fallback.

## Day 3
2026-12-18
**Hours worked:** 3
**Shipped today:** Built the interactive multi-line `WorkloadForm` (`src/components/WorkloadForm.tsx`), `PlainEnglishIntake` with editable review + `Inferred` field badges (`src/components/PlainEnglishIntake.tsx`), and `localStorage`-persisted `TokenTrimWorkspace` (`src/components/TokenTrimWorkspace.tsx`) wired to the deterministic cost engine; implemented `/api/intake` (`src/app/api/intake/route.ts`) with strict Zod catalog validation (`src/lib/intake/`), 8-second `AbortController` timeout, AI-off toggle, and fallback handling; added IP rate limiting (10 req/hr) and a hard $4.50/UTC-day spend cap (`src/lib/security/rate-limit.ts`) plus `.env.example`; wrote 6 intake & guardrail Vitest tests (`src/lib/intake/__tests__/schema.test.ts`); and documented prompts, failure modes, and spend-cap math in `PROMPTS.md`.
**Learned:** Next.js 16 with `cacheComponents: true` rejects `export const dynamic = "force-dynamic"` in Route Handlers, and `.gitignore`'s `.env*` rule requires `!.env.example` so example env templates stay tracked without exposing real `.env` secrets.
**Stuck on:** Neither `GEMINI_API_KEY` nor `OPENAI_API_KEY` is configured in the local/public preview environment yet, so `/api/intake` cleanly falls back with HTTP 503 `ai_unavailable` while the manual calculator and review flow operate deterministically.
**Tomorrow:** Build the full results dashboard (Recharts spend/savings charts, per-lever breakdown, top-3 model alternatives table), add durable Postgres/Supabase spend-cap & shareable report persistence, and wire Resend report emails.
