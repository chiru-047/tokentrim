import { Calculator, ShieldCheck } from "lucide-react";
import { TokenTrimWorkspace } from "@/components/TokenTrimWorkspace";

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

          <nav
            aria-label="Primary"
            className="flex items-center gap-6 text-sm font-medium"
          >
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

      <main
        id="main-content"
        className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-10 px-6 py-10"
      >
        <section aria-labelledby="hero-heading" className="max-w-3xl space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>100% deterministic TypeScript cost math</span>
          </div>

          <h1
            id="hero-heading"
            className="text-3xl font-semibold tracking-tight text-zinc-950 sm:text-5xl dark:text-zinc-50"
          >
            Cut LLM API spend without guesswork.
          </h1>

          <p className="text-base leading-7 text-zinc-700 sm:text-lg dark:text-zinc-300">
            Describe your production AI pipelines in plain English or enter exact
            workload metrics below. TokenTrim calculates deterministic monthly spend,
            quality-matched model downgrades, prompt caching, batching, and routing
            savings across 20 verified December 2026 models.
          </p>
        </section>

        <TokenTrimWorkspace />
      </main>

      <footer className="border-t border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-2 px-6 py-6 text-xs text-zinc-600 sm:flex-row sm:items-center sm:justify-between dark:text-zinc-400">
          <p>TokenTrim &middot; Meterline LLM Cost Optimizer</p>
          <p>
            Deterministic pricing math &middot; Optional schema-validated intake
          </p>
        </div>
      </footer>
    </div>
  );
}
