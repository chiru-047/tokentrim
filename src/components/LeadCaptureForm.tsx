"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  PhoneCall,
} from "lucide-react";
import {
  MONTHLY_SPEND_BANDS,
  type MonthlySpendBand,
} from "@/lib/leads/schema";
import type { SavingsTierClassification } from "@/lib/results/tiers";
import type { WorkloadFormLine } from "@/lib/workloads/presets";

interface LeadCaptureFormProps {
  tierInfo: SavingsTierClassification;
  lines: WorkloadFormLine[];
}

interface LeadSuccessState {
  slug: string;
  reportUrl: string;
  emailSent: boolean;
  emailStatusMessage: string;
}

export function LeadCaptureForm({ tierInfo, lines }: LeadCaptureFormProps) {
  const [email, setEmail] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [role, setRole] = useState("");
  const [monthlySpendBand, setMonthlySpendBand] = useState<
    MonthlySpendBand | ""
  >("");
  const [emailError, setEmailError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [serverNotice, setServerNotice] = useState<string | null>(null);
  const [success, setSuccess] = useState<LeadSuccessState | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setEmailError(null);
    setServerNotice(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEmailError("Please enter a valid work email address.");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: trimmedEmail,
          companyName: companyName.trim() || undefined,
          role: role.trim() || undefined,
          monthlySpendBand: monthlySpendBand || undefined,
          alertOnly: tierInfo.alertOnly,
          lines,
        }),
      });

      const data = (await response.json()) as {
        ok: boolean;
        slug?: string;
        reportUrl?: string;
        emailSent?: boolean;
        emailStatusMessage?: string;
        message?: string;
      };

      if (!response.ok || !data.ok || !data.slug || !data.reportUrl) {
        setServerNotice(
          data.message ??
            "Unable to save your report right now. Your calculated results above remain fully available.",
        );
        return;
      }

      setSuccess({
        slug: data.slug,
        reportUrl: data.reportUrl,
        emailSent: Boolean(data.emailSent),
        emailStatusMessage:
          data.emailStatusMessage ?? "Your report snapshot has been saved.",
      });
    } catch {
      setServerNotice(
        "Network error saving your report. Your local calculation results above are still intact.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCopyLink(reportUrl: string) {
    try {
      const absolute =
        typeof window !== "undefined"
          ? `${window.location.origin}${reportUrl}`
          : reportUrl;
      await navigator.clipboard.writeText(absolute);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  }

  const isPriority = tierInfo.tier === "meterline_priority";
  const isAlertOnly = tierInfo.tier === "alert_only";

  return (
    <section
      aria-labelledby="lead-capture-heading"
      className={`rounded-2xl border p-6 shadow-xs ${
        isPriority
          ? "border-emerald-300 bg-emerald-50/70 dark:border-emerald-800 dark:bg-emerald-950/30"
          : isAlertOnly
            ? "border-zinc-300 bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900/80"
            : "border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
      }`}
    >
      <div className="space-y-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${
            isPriority
              ? "bg-emerald-700 text-white dark:bg-emerald-500 dark:text-zinc-950"
              : isAlertOnly
                ? "bg-zinc-200 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200"
                : "bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-200"
          }`}
        >
          {isPriority ? (
            <PhoneCall className="h-3.5 w-3.5" aria-hidden="true" />
          ) : isAlertOnly ? (
            <Bell className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Mail className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>{tierInfo.badgeLabel}</span>
        </span>

        <h3
          id="lead-capture-heading"
          className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
        >
          {tierInfo.headline}
        </h3>
        <p className="max-w-2xl text-sm leading-6 text-zinc-700 dark:text-zinc-300">
          {tierInfo.description}
        </p>
      </div>

      {success ? (
        <div
          aria-live="polite"
          className="mt-5 space-y-3 rounded-xl border border-emerald-300 bg-white p-4 dark:border-emerald-800 dark:bg-zinc-950"
        >
          <div className="flex items-start gap-2.5">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-zinc-950 dark:text-zinc-50">
                {tierInfo.alertOnly
                  ? "Price-drop alert & snapshot saved"
                  : "Report saved successfully"}
              </p>
              <p className="text-zinc-700 dark:text-zinc-300">
                {success.emailStatusMessage}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              href={success.reportUrl}
              className="inline-flex items-center rounded-lg bg-emerald-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-800"
            >
              Open saved report ({success.reportUrl})
            </Link>
            <button
              type="button"
              onClick={() => handleCopyLink(success.reportUrl)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-800 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                  <span>Copied link</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy link</span>
                </>
              )}
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="lead-email"
                className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
              >
                Work email <span className="text-red-600">*</span>
              </label>
              <input
                id="lead-email"
                type="email"
                required
                value={email}
                placeholder="alex@company.com"
                aria-invalid={Boolean(emailError)}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (emailError) setEmailError(null);
                }}
                className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
              {emailError && (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {emailError}
                </p>
              )}
            </div>

            {!isAlertOnly && (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="lead-company"
                    className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    Company (optional)
                  </label>
                  <input
                    id="lead-company"
                    type="text"
                    maxLength={120}
                    value={companyName}
                    placeholder="Acme Corp"
                    onChange={(e) => setCompanyName(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="lead-role"
                    className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    Role (optional)
                  </label>
                  <input
                    id="lead-role"
                    type="text"
                    maxLength={120}
                    value={role}
                    placeholder="VP Engineering / FinOps"
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="lead-spend-band"
                    className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                  >
                    Monthly AI spend (optional)
                  </label>
                  <select
                    id="lead-spend-band"
                    value={monthlySpendBand}
                    onChange={(e) =>
                      setMonthlySpendBand(
                        e.target.value as MonthlySpendBand | "",
                      )
                    }
                    className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                  >
                    <option value="">Select band...</option>
                    {MONTHLY_SPEND_BANDS.map((band) => (
                      <option key={band} value={band}>
                        {band}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          {serverNotice && (
            <div
              role="status"
              aria-live="polite"
              className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100"
            >
              <AlertCircle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <p>{serverNotice}</p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Shared report links strip all email and company details before
              publishing.
            </p>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-700"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>Saving...</span>
                </>
              ) : (
                <span>{tierInfo.ctaLabel}</span>
              )}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
