# TokenTrim Architecture (`ARCHITECTURE.md`)

TokenTrim is a deterministic LLM cost optimizer and lead-generation wedge built for **Meterline**. It separates natural-language workload extraction (optional LLM) from pricing math (100% deterministic TypeScript).

## System Diagram

```mermaid
flowchart LR
  User["User Browser (Next.js App)"] -->|"Plain-English text (<=1500 chars)"| IntakeAPI["POST /api/intake"]
  User -->|"Multi-line workload state"| CostEngine["Deterministic Cost Engine (TypeScript)"]
  IntakeAPI -->|"10 req/hr/IP + $4.50/day RPC cap"| SpendCap["Supabase intake_daily_spend"]
  IntakeAPI -->|"8s timeout + JSON mode"| Gemini["Gemini Flash-Lite / OpenAI"]
  Gemini -->|"Zod Catalog Validation"| IntakeAPI
  IntakeAPI -->|"Editable Review + Inferred Badges"| User
  User -->|"Confirmed lines"| CostEngine
  CostEngine -->|"KPIs + Lever Chart + Top 3 Options"| Dashboard["ResultsDashboard"]
  Dashboard -->|"Save & Email Report"| LeadsAPI["POST /api/leads & /api/reports"]
  LeadsAPI -->|"Recompute Server-Side + Service Role"| SupabaseDB["Supabase Postgres (RLS Enabled)"]
  LeadsAPI -->|"HTML-escaped Summary"| Resend["Resend Email API"]
  PublicVisitor["Share Link Visitor"] -->|"GET /r/[slug]"| PublicPage["Public Report SSR + SVG Chart"]
  PublicVisitor -->|"GET /api/og/[slug]"| OgRoute["Next/OG 1200x630 PNG"]
  PublicPage -->|"Reports table only (Zero PII)"| SupabaseDB
```

---

## End-to-End Data Flow

1. **Optional Plain-English Intake (`POST /api/intake`):**
   - Client sends up to 1,500 characters (`localStorage` preserves drafts and AI-off preference).
   - Server validates `IntakeRequestSchema`, checks `DISABLE_AI_INTAKE` and API keys, enforces per-IP rolling-hour limits (10 req/hr), and atomically reserves worst-case cost (`$0.01`) in Supabase via `reserve_intake_spend` RPC.
   - Gemini (`gemini-3.1-flash-lite` default) or OpenAI (`gpt-6-luna` fallback) extracts workload JSON under an 8-second `AbortController` timeout.
   - Server normalizes verified legacy aliases (`MODEL_ALIAS_MAP`), validates `(provider, modelId)` strictly against `MODEL_CATALOG` with Zod, reconciles actual token spend (`reconcile_intake_spend`), and returns structured lines with `inferredFields` + `assumptions`.
   - User reviews and edits every extracted line in the **Review Extracted Workload** step before clicking **Confirm & load into calculator**.
2. **Deterministic Cost Engine (`src/lib/cost-engine/`):**
   - Runs 5 sequential non-double-counting levers across 20 verified December 2026 models:
     1. **Model Downgrade** (cheapest model meeting `qualityRequirement` for `taskType`)
     2. **Prompt Caching** (90% cache read / 10% cache write on recommended model's `repeatedPrefixShare`)
     3. **Batch Pricing** (`batchDiscountRate` applied strictly to remaining non-cached input + output spend)
     4. **Smart Routing** (25% of non-batch requests routed to provider's smallest model when staying on a higher-tier `chat` or `RAG/Q&A` model)
     5. **Meterline Committed Capacity** (flat 20% discount on remaining optimized list spend)
3. **Persistence, Lead Capture & Public Share Loop (`/api/reports`, `/api/leads`, `/r/[slug]`, `/api/og/[slug]`):**
   - `POST /api/reports` and `POST /api/leads` **always recompute costs server-side** from validated workload lines (ignoring any client-supplied totals), generate a 10-char `base64url` `public_slug`, persist to `reports` and `leads` in Supabase via `SUPABASE_SERVICE_ROLE_KEY`, and send an HTML-escaped summary email via Resend.
   - `GET /r/[slug]` queries only `reports` (never `leads`), passes rows through `toPublicReport()` to whitelist non-PII fields, renders a zero-JS accessible SVG lever chart for high mobile performance, and emits dynamic `og:image` / `twitter:card` tags pointing to `/api/og/[slug]` (`ImageResponse` 1200×630 PNG).

---

## Stack Justification

- **Next.js 16 App Router + TypeScript:** Co-locates server Route Handlers, React Server Components (`/r/[slug]`), `next/og` PNG generation, and client calculator state in one type-checked codebase.
- **Pure TypeScript Cost Engine:** Eliminates LLM hallucination in pricing math, executes in <1ms locally and server-side, and is unit-tested deterministically.
- **Supabase Postgres with RLS + Service Role:** Keeps `leads` PII unreachable from browser clients (`RLS enabled`, zero `anon`/`authenticated` policies, explicit `service_role` grants) while providing atomic SQL RPCs for spend caps.
- **Resend + Vercel:** Zero-ops transactional email with graceful sandbox degradation (`emailSent: false` fallback) and edge-cached static/PPR delivery.

---

## LLM Cost, Abuse & Latency Bounds

- **Hard Daily Spend Ceiling (`<$5/day`):** `reserve_intake_spend` executes `INSERT ... ON CONFLICT (utc_day) DO UPDATE ... WHERE spend_usd + p_reserve <= p_cap` (`$4.50/UTC day`) atomically in Postgres before any upstream LLM call fires, preventing concurrent serverless instances from racing past `$5/day`.
- **Input & Rate Caps:** 1,500-char prompt limit (`HTTP 400`), 10 req/rolling-hour/IP (`HTTP 429` + `Retry-After`) across `/api/intake`, `/api/reports`, and `/api/leads`, and 64 KB payload caps (`HTTP 413`).
- **Latency & Fallback:** 8-second `AbortController` timeout (`HTTP 504` on timeout); any missing key, rate limit, cap hit, or Zod rejection returns structured `{ fallback: true }` JSON while preserving the user's typed text for the manual form.

---

## Scaling to 10,000 Reports / Day

To support 10,000 saved reports/day (~7 reports/min average, ~30–50 req/sec peak) cleanly:
1. **Distributed Rate Limiting (Upstash Redis):** Move per-IP sliding-window counters from in-memory Maps (`src/lib/security/rate-limit.ts`) to Upstash Redis (`INCR` + `EXPIRE`) so rate limits hold globally across all Vercel regional instances.
2. **Async Email Queue:** Decouple Resend delivery from the `POST /api/leads` request lifecycle using a queue (e.g., Upstash QStash or Supabase pgmq) with retries so slow SMTP/API responses never block lead confirmation.
3. **OG Image CDN Caching & Read Replicas:** Add `s-maxage=86400, stale-while-revalidate=604800` on `/api/og/[slug]` (since saved report snapshots are immutable) and index `reports(created_at)` for retention/archival jobs.
4. **Supabase Connection Pooling:** Route high-concurrency server reads/writes through Supavisor transaction pooling and partition `leads` / `reports` if retention exceeds multi-million rows.
