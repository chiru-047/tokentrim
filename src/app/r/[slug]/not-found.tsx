import Link from "next/link";
import { Calculator, FileQuestion } from "lucide-react";

export default function PublicReportNotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-900 dark:bg-zinc-950 dark:text-zinc-50">
      <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-700 text-white"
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
          </Link>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-6 py-16">
        <section className="rounded-2xl border border-zinc-200 bg-white p-8 text-center shadow-xs dark:border-zinc-800 dark:bg-zinc-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
            <FileQuestion className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
            Audit report not found
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            This TokenTrim report link is invalid or does not exist. Run a fresh
            deterministic cost audit on your own LLM stack in seconds.
          </p>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex items-center rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              Run this audit on your own LLM stack
            </Link>
          </div>
        </section>
      </main>
    </div>
  );
}
