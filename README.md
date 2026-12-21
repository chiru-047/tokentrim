# TokenTrim by Meterline

**TokenTrim** is a deterministic LLM cost optimizer built for engineering and FinOps teams running production AI workloads across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI (Llama). Describe your stack in plain English or enter exact workload metrics to see non-double-counted monthly savings across model downgrades, prompt caching, batching, smart routing, and committed capacity—then share a privacy-stripped report link.

## Live Links

- **Production App:** https://tokentrim-fawn.vercel.app
- **Sample Public Report:** https://tokentrim-fawn.vercel.app/r/ib70gfwgZw
- **GitHub Repository:** https://github.com/chiru-047/tokentrim

## Screenshots

### 1. Plain-English Intake & Multi-Line Workload Form
![Plain-English Intake and Multi-Line Workload Editor](public/screenshots/01-intake-and-form.png)

### 2. Results Dashboard & Sequential Lever Chart
![Results Dashboard KPI Cards and Sequential Lever Chart](public/screenshots/02-results-dashboard.png)

### 3. Per-Line Top 3 Model Comparison & Meterline CTA
![Per-Line Top 3 Model Comparison and Meterline Lead Capture](public/screenshots/03-line-breakdown-and-cta.png)

### 4. Privacy-Stripped Public Report (`/r/ib70gfwgZw`)
![Privacy-Stripped Public Report with Share Growth Loop](public/screenshots/04-public-share-report.png)

## Demo Video

- **60–90s Walkthrough Video (Direct MP4):** https://github.com/chiru-047/tokentrim/releases/download/v1.0-demo/tokentrim-demo.mp4
- **GitHub Release Page:** https://github.com/chiru-047/tokentrim/releases/tag/v1.0-demo

---

## Quick Start

### 1. Install & Run Locally

```bash
git clone https://github.com/chiru-047/tokentrim.git
cd tokentrim
npm ci
cp .env.example .env.local   # Add optional keys; manual calculator works without any keys
npm run dev
```

Open `http://localhost:3000`. To run all verification checks:

```bash
npm run lint
npx next typegen
npx tsc --noEmit
npm test
npm run build
```

### 2. Database Setup (Supabase)

Create a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) in the SQL Editor to create `reports`, `leads`, `intake_daily_spend`, Row Level Security policies, `service_role` grants, and atomic `reserve_intake_spend` / `reconcile_intake_spend` RPCs.

### 3. Deploy to Vercel

Import `chiru-047/tokentrim` in Vercel (Next.js preset, Root Directory `./`), configure the environment variables below for **Production**, and deploy.

### Environment Variables

| Variable | Required? | Purpose |
| --- | --- | --- |
| `GEMINI_API_KEY` | Optional | Enables Gemini Flash-Lite parsing on `/api/intake` (falls back gracefully to manual form if unset). |
| `OPENAI_API_KEY` | Optional | Fallback LLM provider for `/api/intake` when `GEMINI_API_KEY` is unset. |
| `INTAKE_MODEL` | Optional | Overrides the default intake model (`gemini-3.1-flash-lite` or `gpt-6-luna`). |
| `INTAKE_DAILY_CAP_USD` | Optional | Hard UTC-day LLM spend ceiling in USD (clamped strictly at `<= 4.50`). |
| `DISABLE_AI_INTAKE` | Optional | Set `"true"` to disable `/api/intake` server-side while keeping the manual calculator active. |
| `SUPABASE_URL` | Optional* | Supabase project URL for saving `/r/[slug]` reports, leads, and durable daily spend caps. |
| `SUPABASE_SERVICE_ROLE_KEY` | Optional* | Server-only Supabase service-role key (`*required for report persistence`). Never expose to client bundles. |
| `RESEND_API_KEY` | Optional | Enables transactional report & price-drop alert emails via Resend (`emailSent: false` fallback if unset). |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address (defaults to `TokenTrim <reports@tokentrim.dev>`; sandbox uses `onboarding@resend.dev`). |
| `NEXT_PUBLIC_APP_URL` | Optional | Public origin used in emails and share links (defaults to `https://tokentrim-fawn.vercel.app`). |

---

## Decisions

1. **Deterministic TypeScript Cost Engine vs. LLM Pricing Math:** All dollar math and model selection run in pure TypeScript (`src/lib/cost-engine/`). The LLM is isolated strictly to plain-English extraction (`/api/intake`) with an editable review step so pricing can never hallucinate.
2. **Sequential Non-Double-Counting Levers:** Model Downgrade runs first; Prompt Caching runs on the *recommended* model; Batch Pricing applies only to remaining non-cached spend; Smart Routing applies only to 25% of non-batch requests on eligible `chat`/`RAG/Q&A` tasks; Meterline's 20% discount applies last.
3. **Together AI for Open-Weight Llama Models:** Chosen over Groq because Groq shifted Llama 3.1/3.3 self-serve pricing behind Contact Sales, whereas Together AI publishes transparent serverless rates and a 50% Batch Inference discount (`PRICING_SOURCES.md`).
4. **Atomic Postgres RPCs for Daily LLM Spend Caps:** `reserve_intake_spend` uses `INSERT ... ON CONFLICT DO UPDATE ... WHERE` inside Supabase (`supabase/schema.sql`) so concurrent Vercel lambdas cannot race past the `$4.50/UTC day` ceiling.
5. **Zero-JS SVG Lever Chart on `/r/[slug]` + Lazy Recharts on `/`:** Code-splitting Recharts with `next/dynamic` on `/` and rendering a pure server-side SVG chart on public `/r/[slug]` pages eliminated 480ms of mobile Total Blocking Time, achieving **96–98 Performance** and **100 Accessibility / Best Practices** in mobile Lighthouse.

## Post-v1 Roadmap

- **Direct Provider & OpenRouter CSV Billing Import:** Allow teams to paste or upload monthly usage CSV exports from OpenAI, Anthropic, or OpenRouter instead of typing workload lines manually (requested during customer discovery in [`CUSTOMER_CONVERSATIONS.md`](CUSTOMER_CONVERSATIONS.md)).
