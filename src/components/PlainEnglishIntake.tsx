"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  CheckCircle2,
  Info,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import type { ProviderId, QualityRequirement, TaskType } from "@/lib/cost-engine";
import {
  MAX_INTAKE_DESCRIPTION_CHARS,
  type InferredField,
  type IntakeApiResponse,
  type IntakeExtractedLine,
} from "@/lib/intake/schema";
import {
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_TYPE_OPTIONS,
  type WorkloadFormLine,
  createNewLineId,
  getModelsForProvider,
} from "@/lib/workloads/presets";

interface PlainEnglishIntakeProps {
  draft: string;
  onDraftChange: (value: string) => void;
  aiDisabled: boolean;
  onToggleAiDisabled: (disabled: boolean) => void;
  onConfirmExtractedLines: (lines: WorkloadFormLine[]) => void;
  onJumpToManualForm: () => void;
}

const SAMPLE_DESCRIPTIONS = [
  "We run 300k customer support chats/month on Claude Opus 5.5 with a long system prompt, plus 500k overnight ticket classifications on GPT-5.4.",
  "Our engineering team sends 120k coding prompts/month to GPT-5.4 (~2,500 input tokens, ~500 output tokens) and wants frontier quality.",
];

export function PlainEnglishIntake({
  draft,
  onDraftChange,
  aiDisabled,
  onToggleAiDisabled,
  onConfirmExtractedLines,
  onJumpToManualForm,
}: PlainEnglishIntakeProps) {
  const [isLoading, setIsLoading] = useState(false);
  const [fallbackMessage, setFallbackMessage] = useState<string | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [reviewedLines, setReviewedLines] = useState<IntakeExtractedLine[] | null>(
    null,
  );

  const remainingChars = MAX_INTAKE_DESCRIPTION_CHARS - draft.length;
  const isOverLimit = draft.length > MAX_INTAKE_DESCRIPTION_CHARS;

  async function handleExtractSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFallbackMessage(null);

    if (aiDisabled) {
      setFallbackMessage(
        "AI intake is currently turned off. Use the manual workload form below or re-enable AI intake.",
      );
      return;
    }

    const trimmed = draft.trim();
    if (!trimmed) {
      setFallbackMessage("Please describe your LLM workload before parsing.");
      return;
    }
    if (trimmed.length > MAX_INTAKE_DESCRIPTION_CHARS) {
      setFallbackMessage(
        `Description exceeds ${MAX_INTAKE_DESCRIPTION_CHARS} characters. Please shorten it or enter your workload manually below.`,
      );
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description: trimmed }),
      });

      const payload = (await response.json()) as IntakeApiResponse;
      if (!response.ok || !payload.ok) {
        const message = !payload.ok
          ? payload.message
          : "Plain-English intake is unavailable right now. Please use the manual form below.";
        setFallbackMessage(message);
        return;
      }

      setModelUsed(payload.modelUsed);
      setReviewedLines(payload.lines);
    } catch {
      setFallbackMessage(
        "Network error reaching /api/intake. Your typed text is preserved—please continue in the manual workload form below.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  function updateReviewedLine<K extends keyof IntakeExtractedLine>(
    index: number,
    key: K,
    value: IntakeExtractedLine[K],
  ) {
    setReviewedLines((prev) => {
      if (!prev) return prev;
      return prev.map((line, i) => {
        if (i !== index) return line;
        if (key === "provider") {
          const nextProvider = value as ProviderId;
          const providerModels = getModelsForProvider(nextProvider);
          return {
            ...line,
            provider: nextProvider,
            modelId: providerModels[0]?.id ?? line.modelId,
          };
        }
        return { ...line, [key]: value };
      });
    });
  }

  function getInferredBadge(line: IntakeExtractedLine, field: InferredField) {
    if (!line.inferredFields.includes(field)) return null;
    const tooltip = line.fieldAssumptions?.[field] ?? line.assumptions;
    return (
      <span
        title={tooltip}
        className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-900 dark:bg-amber-950/80 dark:text-amber-200"
      >
        <Info className="h-3 w-3" aria-hidden="true" />
        Inferred
      </span>
    );
  }

  function handleConfirmAndLoad() {
    if (!reviewedLines || reviewedLines.length === 0) return;
    const mapped: WorkloadFormLine[] = reviewedLines.map((line) => ({
      id: createNewLineId(),
      name: line.name,
      provider: line.provider,
      modelId: line.modelId,
      requestsPerMonth: line.requestsPerMonth,
      avgInputTokens: line.avgInputTokens,
      avgOutputTokens: line.avgOutputTokens,
      taskType: line.taskType,
      qualityRequirement: line.qualityRequirement,
      repeatedPrefixShare: line.repeatedPrefixShare,
      batchShare: line.batchShare,
    }));
    onConfirmExtractedLines(mapped);
    setReviewedLines(null);
    setFallbackMessage(null);
  }

  return (
    <section
      id="plain-english-intake"
      aria-labelledby="intake-heading"
      className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Sparkles
            className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <h2
              id="intake-heading"
              className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              Plain-English Intake
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Optional AI parser extracts structured fields for review before any math runs.
            </p>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={aiDisabled}
          onClick={() => onToggleAiDisabled(!aiDisabled)}
          className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${
            aiDisabled
              ? "border-zinc-300 bg-zinc-100 text-zinc-900 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-100"
              : "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-200"
          }`}
        >
          <span
            aria-hidden="true"
            className={`h-2 w-2 rounded-full ${
              aiDisabled ? "bg-zinc-500" : "bg-emerald-600 dark:bg-emerald-400"
            }`}
          />
          <span>Use manual form only (AI {aiDisabled ? "off" : "on"})</span>
        </button>
      </div>

      <form onSubmit={handleExtractSubmit} className="mt-5 space-y-4">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="intake-description"
              className="block text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Describe your AI workloads in plain English
            </label>
            <span
              className={`text-xs font-mono ${
                isOverLimit
                  ? "font-semibold text-red-600 dark:text-red-400"
                  : "text-zinc-500 dark:text-zinc-400"
              }`}
              aria-live="polite"
            >
              {draft.length} / {MAX_INTAKE_DESCRIPTION_CHARS} chars (
              {Math.max(0, remainingChars)} left)
            </span>
          </div>

          <textarea
            id="intake-description"
            rows={4}
            maxLength={MAX_INTAKE_DESCRIPTION_CHARS}
            value={draft}
            onChange={(e) => onDraftChange(e.target.value)}
            disabled={aiDisabled || isLoading}
            placeholder="Example: We run 300k support chats/month on Claude Opus 5.5 with a repeated 1,000-token system prompt, plus 500k overnight classification jobs on GPT-5.4."
            className="w-full rounded-xl border border-zinc-300 bg-white px-3.5 py-2.5 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 disabled:cursor-not-allowed disabled:bg-zinc-100 disabled:text-zinc-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:disabled:bg-zinc-900"
          />

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-zinc-500 dark:text-zinc-400">
              Try an example:
            </span>
            {SAMPLE_DESCRIPTIONS.map((sample, idx) => (
              <button
                key={idx}
                type="button"
                disabled={aiDisabled || isLoading}
                onClick={() => onDraftChange(sample)}
                className="rounded-lg border border-zinc-200 bg-zinc-50 px-2.5 py-1 text-xs text-zinc-700 transition-colors hover:border-emerald-300 hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 dark:hover:border-emerald-700"
              >
                Sample #{idx + 1}
              </button>
            ))}
          </div>
        </div>

        {fallbackMessage && (
          <div
            role="status"
            className="flex flex-col gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/80 dark:bg-amber-950/40 dark:text-amber-100"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <p>{fallbackMessage}</p>
            </div>
            <button
              type="button"
              onClick={onJumpToManualForm}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-zinc-950 dark:hover:bg-amber-400"
            >
              <span>Go to manual form</span>
              <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={aiDisabled || isLoading || isOverLimit || !draft.trim()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 disabled:cursor-not-allowed disabled:bg-zinc-200 disabled:text-zinc-700 dark:disabled:bg-zinc-800 dark:disabled:text-zinc-300"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Extracting workload...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>Extract Workload for Review</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={onJumpToManualForm}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <span>Skip to manual form</span>
          </button>
        </div>
      </form>

      {reviewedLines && reviewedLines.length > 0 && (
        <div
          aria-labelledby="review-extracted-heading"
          className="mt-6 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/20"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3
                id="review-extracted-heading"
                className="text-base font-semibold text-zinc-950 dark:text-zinc-50"
              >
                Review Extracted Workload ({reviewedLines.length}{" "}
                {reviewedLines.length === 1 ? "line" : "lines"})
              </h3>
              <p className="text-xs text-zinc-600 dark:text-zinc-400">
                Verify or edit fields before loading into the deterministic calculator
                {modelUsed ? ` (parsed by ${modelUsed})` : ""}.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReviewedLines(null)}
              className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium text-zinc-600 hover:bg-zinc-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Discard</span>
            </button>
          </div>

          <div className="space-y-4">
            {reviewedLines.map((line, index) => {
              const providerModels = getModelsForProvider(line.provider);
              return (
                <div
                  key={index}
                  className="space-y-3 rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Extracted Line #{index + 1}
                    </span>
                    <p className="text-xs text-zinc-600 dark:text-zinc-400">
                      <strong>Assumptions:</strong> {line.assumptions}
                    </p>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-name-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Workload label
                        </label>
                        {getInferredBadge(line, "name")}
                      </div>
                      <input
                        id={`review-name-${index}`}
                        type="text"
                        value={line.name}
                        onChange={(e) =>
                          updateReviewedLine(index, "name", e.target.value)
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-provider-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Provider
                        </label>
                        {getInferredBadge(line, "provider")}
                      </div>
                      <select
                        id={`review-provider-${index}`}
                        value={line.provider}
                        onChange={(e) =>
                          updateReviewedLine(
                            index,
                            "provider",
                            e.target.value as ProviderId,
                          )
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        {(Object.keys(PROVIDER_LABELS) as ProviderId[]).map(
                          (pid) => (
                            <option key={pid} value={pid}>
                              {PROVIDER_LABELS[pid]}
                            </option>
                          ),
                        )}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-model-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Model
                        </label>
                        {getInferredBadge(line, "modelId")}
                      </div>
                      <select
                        id={`review-model-${index}`}
                        value={line.modelId}
                        onChange={(e) =>
                          updateReviewedLine(index, "modelId", e.target.value)
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        {providerModels.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.displayName}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-requests-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Requests / month
                        </label>
                        {getInferredBadge(line, "requestsPerMonth")}
                      </div>
                      <input
                        id={`review-requests-${index}`}
                        type="number"
                        min={1}
                        value={line.requestsPerMonth}
                        onChange={(e) =>
                          updateReviewedLine(
                            index,
                            "requestsPerMonth",
                            Math.max(1, Number(e.target.value) || 1),
                          )
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-input-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Avg input tokens
                        </label>
                        {getInferredBadge(line, "avgInputTokens")}
                      </div>
                      <input
                        id={`review-input-${index}`}
                        type="number"
                        min={1}
                        value={line.avgInputTokens}
                        onChange={(e) =>
                          updateReviewedLine(
                            index,
                            "avgInputTokens",
                            Math.max(1, Number(e.target.value) || 1),
                          )
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-output-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Avg output tokens
                        </label>
                        {getInferredBadge(line, "avgOutputTokens")}
                      </div>
                      <input
                        id={`review-output-${index}`}
                        type="number"
                        min={1}
                        value={line.avgOutputTokens}
                        onChange={(e) =>
                          updateReviewedLine(
                            index,
                            "avgOutputTokens",
                            Math.max(1, Number(e.target.value) || 1),
                          )
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      />
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-task-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Task type
                        </label>
                        {getInferredBadge(line, "taskType")}
                      </div>
                      <select
                        id={`review-task-${index}`}
                        value={line.taskType}
                        onChange={(e) =>
                          updateReviewedLine(
                            index,
                            "taskType",
                            e.target.value as TaskType,
                          )
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        {TASK_TYPE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <label
                          htmlFor={`review-quality-${index}`}
                          className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Quality requirement
                        </label>
                        {getInferredBadge(line, "qualityRequirement")}
                      </div>
                      <select
                        id={`review-quality-${index}`}
                        value={line.qualityRequirement}
                        onChange={(e) =>
                          updateReviewedLine(
                            index,
                            "qualityRequirement",
                            e.target.value as QualityRequirement,
                          )
                        }
                        className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                      >
                        {QUALITY_REQUIREMENT_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <label
                            htmlFor={`review-prefix-${index}`}
                            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            Prefix %
                          </label>
                          {getInferredBadge(line, "repeatedPrefixShare")}
                        </div>
                        <input
                          id={`review-prefix-${index}`}
                          type="number"
                          min={0}
                          max={100}
                          value={Math.round(line.repeatedPrefixShare * 100)}
                          onChange={(e) =>
                            updateReviewedLine(
                              index,
                              "repeatedPrefixShare",
                              Math.min(100, Math.max(0, Number(e.target.value) || 0)) /
                                100,
                            )
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-1">
                          <label
                            htmlFor={`review-batch-${index}`}
                            className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                          >
                            Batch %
                          </label>
                          {getInferredBadge(line, "batchShare")}
                        </div>
                        <input
                          id={`review-batch-${index}`}
                          type="number"
                          min={0}
                          max={100}
                          value={Math.round(line.batchShare * 100)}
                          onChange={(e) =>
                            updateReviewedLine(
                              index,
                              "batchShare",
                              Math.min(100, Math.max(0, Number(e.target.value) || 0)) /
                                100,
                            )
                          }
                          className="w-full rounded-lg border border-zinc-300 bg-white px-2.5 py-1.5 text-sm dark:border-zinc-700 dark:bg-zinc-950"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleConfirmAndLoad}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              <span>Confirm &amp; load into calculator</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
