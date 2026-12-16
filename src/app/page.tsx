import { Calculator, MessageSquareText, ShieldCheck, Sparkles } from "lucide-react";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-md focus:bg-zinc-900 focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white dark:focus:bg-zinc-100 dark:focus:text-zinc-900"
      >
        Skip to main content
      </a>

      <header className="border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-900/90">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-600 text-white"
              aria-hidden="true"
            >
              <Calculator className="h-5 w-5" />
            </span>
            <div>
              <p className="text-base font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
                TokenTrim
              </p>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                by Meterline
              </p>
            </div>
          </div>

          <nav aria-label="Primary" className="flex items-center gap-6 text-sm font-medium">
            <a
              href="#plain-english-intake"
              className="text-zinc-700 transition-colors hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 dark:text-zinc-300 dark:hover:text-emerald-400"
            >
              Plain-English Intake
            </a>
            <a
              href="#manual-workload"
              className="text-zinc-700 transition-colors hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-emerald-600 dark:text-zinc-300 dark:hover:text-emerald-400"
            >
              Manual Form
            </a>
          </nav>
        </div>
      </header>

      <main id="main-content" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-12 px-6 py-12">
        <section aria-labelledby="hero-heading" className="max-w-3xl space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>100% deterministic TypeScript cost math</span>
          </div>

          <h1
            id="hero-heading"
            className="text-4xl font-semibold tracking-tight text-zinc-950 sm:text-5xl dark:text-zinc-50"
          >
            Cut LLM API spend without guesswork.
          </h1>

          <p className="text-lg leading-7 text-zinc-700 dark:text-zinc-300">
            TokenTrim helps engineering and FinOps teams translate production AI
            workloads into transparent monthly cost breakdowns, tier-matched model
            alternatives, and concrete savings levers—powered by deterministic pricing
            rules rather than black-box estimates.
          </p>
        </section>

        <div className="grid gap-8 lg:grid-cols-2">
          <section
            id="plain-english-intake"
            aria-labelledby="intake-heading"
            className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Sparkles
                    className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <h2
                    id="intake-heading"
                    className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
                  >
                    Plain-English Intake
                  </h2>
                </div>
                <span className="shrink-0 rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  Day 3 Placeholder
                </span>
              </div>

              <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                Describe your LLM feature in plain English—traffic volume, prompt
                size, latency needs, and current model—and TokenTrim will extract a
                validated workload spec to feed the deterministic cost engine.
              </p>

              <div className="space-y-2">
                <label
                  htmlFor="intake-preview"
                  className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                >
                  Workload description
                </label>
                <textarea
                  id="intake-preview"
                  rows={4}
                  disabled
                  aria-describedby="intake-placeholder-note"
                  placeholder="Example: We run 40,000 support ticket summaries per day on a flagship model with ~1,800 input tokens and ~250 output tokens..."
                  className="w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-500 placeholder:text-zinc-400 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
                />
                <p
                  id="intake-placeholder-note"
                  className="text-xs text-zinc-500 dark:text-zinc-400"
                >
                  Structured intake parsing via <code>/api/intake</code> will be
                  enabled on Day 3 with Zod validation and automatic manual-form
                  fallback.
                </p>
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                disabled
                className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
              >
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                Parse Workload (Coming Day 3)
              </button>
            </div>
          </section>

          <section
            id="manual-workload"
            aria-labelledby="manual-heading"
            className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Calculator
                    className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
                    aria-hidden="true"
                  />
                  <h2
                    id="manual-heading"
                    className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
                  >
                    Manual Workload Form
                  </h2>
                </div>
                <span className="shrink-0 rounded-md bg-zinc-100 px-2.5 py-1 text-xs font-medium text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                  Day 2 Placeholder
                </span>
              </div>

              <p className="text-sm leading-6 text-zinc-600 dark:text-zinc-400">
                Enter exact token counts, daily call volume, current model, and
                caching or batching eligibility to compute deterministic monthly spend
                and downgrade savings.
              </p>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-model-preview"
                    className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    Current model
                  </label>
                  <input
                    id="manual-model-preview"
                    type="text"
                    disabled
                    value="Configured on Day 2"
                    readOnly
                    className="w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-requests-preview"
                    className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    Requests / day
                  </label>
                  <input
                    id="manual-requests-preview"
                    type="text"
                    disabled
                    value="e.g. 25,000"
                    readOnly
                    className="w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-input-tokens-preview"
                    className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    Avg. input tokens
                  </label>
                  <input
                    id="manual-input-tokens-preview"
                    type="text"
                    disabled
                    value="e.g. 1,500"
                    readOnly
                    className="w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="manual-output-tokens-preview"
                    className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    Avg. output tokens
                  </label>
                  <input
                    id="manual-output-tokens-preview"
                    type="text"
                    disabled
                    value="e.g. 300"
                    readOnly
                    className="w-full cursor-not-allowed rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-400"
                  />
                </div>
              </div>
            </div>

            <div className="mt-6">
              <button
                type="button"
                disabled
                className="inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl bg-zinc-200 px-4 py-2.5 text-sm font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400"
              >
                <Calculator className="h-4 w-4" aria-hidden="true" />
                Calculate Savings (Coming Day 2)
              </button>
            </div>
          </section>
        </div>
      </main>

      <footer className="border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-6 text-xs text-zinc-600 sm:flex-row sm:items-center sm:justify-between dark:text-zinc-400">
          <p>TokenTrim &middot; Meterline Internal &amp; Customer Cost Optimizer</p>
          <p>Day 1 foundation shell &middot; Deterministic pricing engine arrives Day 2</p>
        </div>
      </footer>
    </div>
  );
}
