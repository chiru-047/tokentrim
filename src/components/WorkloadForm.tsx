"use client";

import { useState, type RefObject } from "react";
import {
  Calculator,
  Copy,
  Plus,
  Trash2,
  Zap,
} from "lucide-react";
import type {
  CostAnalysisResult,
  ProviderId,
  QualityRequirement,
  TaskType,
} from "@/lib/cost-engine";
import {
  PROVIDER_LABELS,
  QUALITY_REQUIREMENT_OPTIONS,
  TASK_TYPE_OPTIONS,
  WORKLOAD_PRESETS,
  type WorkloadFormLine,
  createDefaultWorkloadLine,
  createNewLineId,
  getModelsForProvider,
} from "@/lib/workloads/presets";

interface WorkloadFormProps {
  lines: WorkloadFormLine[];
  onChangeLines: (lines: WorkloadFormLine[]) => void;
  onCalculate: (lines: WorkloadFormLine[]) => void;
  analysisResult: CostAnalysisResult | null;
  sectionRef?: RefObject<HTMLElement | null>;
}

interface LineValidationErrors {
  requestsPerMonth?: string;
  avgInputTokens?: string;
  avgOutputTokens?: string;
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

function validateLine(line: WorkloadFormLine): LineValidationErrors {
  const errors: LineValidationErrors = {};
  if (!Number.isFinite(line.requestsPerMonth) || line.requestsPerMonth < 0) {
    errors.requestsPerMonth = "Must be 0 or greater.";
  }
  if (!Number.isFinite(line.avgInputTokens) || line.avgInputTokens < 1) {
    errors.avgInputTokens = "Must be at least 1 token.";
  }
  if (!Number.isFinite(line.avgOutputTokens) || line.avgOutputTokens < 1) {
    errors.avgOutputTokens = "Must be at least 1 token.";
  }
  return errors;
}

export function WorkloadForm({
  lines,
  onChangeLines,
  onCalculate,
  analysisResult,
  sectionRef,
}: WorkloadFormProps) {
  const [validationById, setValidationById] = useState<
    Record<string, LineValidationErrors>
  >({});

  function updateLine<K extends keyof WorkloadFormLine>(
    lineId: string,
    field: K,
    value: WorkloadFormLine[K],
  ) {
    const updated = lines.map((line) => {
      if (line.id !== lineId) return line;
      if (field === "provider") {
        const nextProvider = value as ProviderId;
        const models = getModelsForProvider(nextProvider);
        return {
          ...line,
          provider: nextProvider,
          modelId: models[0]?.id ?? line.modelId,
        };
      }
      return { ...line, [field]: value };
    });
    onChangeLines(updated);
    setValidationById((prev) => {
      const next = { ...prev };
      delete next[lineId];
      return next;
    });
  }

  function handleAddLine() {
    onChangeLines([
      ...lines,
      {
        ...createDefaultWorkloadLine(lines.length + 1),
        id: createNewLineId(),
      },
    ]);
  }

  function handleDuplicateLine(source: WorkloadFormLine) {
    const copy: WorkloadFormLine = {
      ...source,
      id: createNewLineId(),
      name: `${source.name} (Copy)`,
    };
    onChangeLines([...lines, copy]);
  }

  function handleRemoveLine(lineId: string) {
    if (lines.length <= 1) return;
    onChangeLines(lines.filter((line) => line.id !== lineId));
  }

  function handleApplyPreset(presetId: string) {
    const preset = WORKLOAD_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const cloned = preset.lines.map((l) => ({
      ...l,
      id: createNewLineId(),
    }));
    onChangeLines(cloned);
    setValidationById({});
    onCalculate(cloned);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const errors: Record<string, LineValidationErrors> = {};
    let hasError = false;
    for (const line of lines) {
      const lineErr = validateLine(line);
      if (Object.keys(lineErr).length > 0) {
        errors[line.id] = lineErr;
        hasError = true;
      }
    }
    setValidationById(errors);
    if (hasError) return;
    onCalculate(lines);
  }

  return (
    <section
      id="manual-workload"
      ref={sectionRef}
      tabIndex={-1}
      aria-labelledby="manual-heading"
      className="space-y-6 rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs focus:outline-none dark:border-zinc-800 dark:bg-zinc-900"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-center gap-2.5">
          <Calculator
            className="h-5 w-5 text-emerald-600 dark:text-emerald-400"
            aria-hidden="true"
          />
          <div>
            <h2
              id="manual-heading"
              className="text-xl font-semibold tracking-tight text-zinc-950 dark:text-zinc-50"
            >
              Manual Workload Editor
            </h2>
            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Add one or more production AI pipelines. Deterministic TypeScript pricing math runs locally.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleAddLine}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-300 bg-white px-3.5 py-2 text-xs font-medium text-zinc-800 transition-colors hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:hover:bg-zinc-800"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Add workload line</span>
        </button>
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium text-zinc-700 dark:text-zinc-300">
          One-click presets:
        </p>
        <div className="flex flex-wrap gap-2">
          {WORKLOAD_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => handleApplyPreset(preset.id)}
              title={preset.summary}
              className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5 text-xs font-medium text-zinc-800 transition-colors hover:border-emerald-300 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:border-emerald-700"
            >
              <Zap className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              <span>{preset.label}</span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="space-y-5">
          {lines.map((line, index) => {
            const providerModels = getModelsForProvider(line.provider);
            const errors = validationById[line.id] ?? {};
            const prefixPct = Math.round(line.repeatedPrefixShare * 100);
            const batchPct = Math.round(line.batchShare * 100);

            return (
              <fieldset
                key={line.id}
                className="space-y-4 rounded-xl border border-zinc-200 bg-zinc-50/70 p-4 dark:border-zinc-800 dark:bg-zinc-950/60"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <legend className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                    Workload #{index + 1}
                    {line.name ? `: ${line.name}` : ""}
                  </legend>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDuplicateLine(line)}
                      aria-label={`Duplicate workload ${index + 1}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Duplicate</span>
                    </button>
                    <button
                      type="button"
                      disabled={lines.length <= 1}
                      onClick={() => handleRemoveLine(line.id)}
                      aria-label={`Remove workload ${index + 1}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40 dark:border-zinc-700 dark:bg-zinc-900 dark:text-red-400 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-name-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Workload label (optional)
                    </label>
                    <input
                      id={`line-name-${line.id}`}
                      type="text"
                      value={line.name}
                      placeholder="e.g. Support bot"
                      onChange={(e) =>
                        updateLine(line.id, "name", e.target.value)
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-provider-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Current provider
                    </label>
                    <select
                      id={`line-provider-${line.id}`}
                      value={line.provider}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "provider",
                          e.target.value as ProviderId,
                        )
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {(Object.keys(PROVIDER_LABELS) as ProviderId[]).map(
                        (providerId) => (
                          <option key={providerId} value={providerId}>
                            {PROVIDER_LABELS[providerId]}
                          </option>
                        ),
                      )}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-model-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Current model
                    </label>
                    <select
                      id={`line-model-${line.id}`}
                      value={line.modelId}
                      onChange={(e) =>
                        updateLine(line.id, "modelId", e.target.value)
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {providerModels.map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.displayName} (${model.inputPricePer1M}/$
                          {model.outputPricePer1M})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-requests-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Requests per month
                    </label>
                    <input
                      id={`line-requests-${line.id}`}
                      type="number"
                      min={0}
                      step={1000}
                      value={line.requestsPerMonth}
                      aria-invalid={Boolean(errors.requestsPerMonth)}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "requestsPerMonth",
                          Number(e.target.value),
                        )
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    {errors.requestsPerMonth && (
                      <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                        {errors.requestsPerMonth}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-input-tokens-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Avg input tokens / request
                    </label>
                    <input
                      id={`line-input-tokens-${line.id}`}
                      type="number"
                      min={1}
                      step={50}
                      value={line.avgInputTokens}
                      aria-invalid={Boolean(errors.avgInputTokens)}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "avgInputTokens",
                          Number(e.target.value),
                        )
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    {errors.avgInputTokens && (
                      <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                        {errors.avgInputTokens}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-output-tokens-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Avg output tokens / request
                    </label>
                    <input
                      id={`line-output-tokens-${line.id}`}
                      type="number"
                      min={1}
                      step={25}
                      value={line.avgOutputTokens}
                      aria-invalid={Boolean(errors.avgOutputTokens)}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "avgOutputTokens",
                          Number(e.target.value),
                        )
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    />
                    {errors.avgOutputTokens && (
                      <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                        {errors.avgOutputTokens}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-task-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Task type
                    </label>
                    <select
                      id={`line-task-${line.id}`}
                      value={line.taskType}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "taskType",
                          e.target.value as TaskType,
                        )
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {TASK_TYPE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor={`line-quality-${line.id}`}
                      className="block text-xs font-medium text-zinc-800 dark:text-zinc-200"
                    >
                      Quality requirement
                    </label>
                    <select
                      id={`line-quality-${line.id}`}
                      value={line.qualityRequirement}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "qualityRequirement",
                          e.target.value as QualityRequirement,
                        )
                      }
                      className="w-full rounded-lg border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                    >
                      {QUALITY_REQUIREMENT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`line-prefix-slider-${line.id}`}
                        className="text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        Repeated prefix share
                      </label>
                      <div className="flex items-center gap-1">
                        <label
                          htmlFor={`line-prefix-num-${line.id}`}
                          className="sr-only"
                        >
                          Repeated prefix share percentage
                        </label>
                        <input
                          id={`line-prefix-num-${line.id}`}
                          type="number"
                          min={0}
                          max={100}
                          value={prefixPct}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              "repeatedPrefixShare",
                              Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0),
                              ) / 100,
                            )
                          }
                          className="w-16 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-right font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                        />
                        <span className="text-xs text-zinc-500">%</span>
                      </div>
                    </div>
                    <input
                      id={`line-prefix-slider-${line.id}`}
                      type="range"
                      min={0}
                      max={100}
                      value={prefixPct}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "repeatedPrefixShare",
                          Number(e.target.value) / 100,
                        )
                      }
                      className="w-full accent-emerald-600"
                    />
                  </div>

                  <div className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                    <div className="flex items-center justify-between gap-2">
                      <label
                        htmlFor={`line-batch-slider-${line.id}`}
                        className="text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        24h deferrable batch share
                      </label>
                      <div className="flex items-center gap-1">
                        <label
                          htmlFor={`line-batch-num-${line.id}`}
                          className="sr-only"
                        >
                          24-hour deferrable batch share percentage
                        </label>
                        <input
                          id={`line-batch-num-${line.id}`}
                          type="number"
                          min={0}
                          max={100}
                          value={batchPct}
                          onChange={(e) =>
                            updateLine(
                              line.id,
                              "batchShare",
                              Math.min(
                                100,
                                Math.max(0, Number(e.target.value) || 0),
                              ) / 100,
                            )
                          }
                          className="w-16 rounded-md border border-zinc-300 bg-white px-2 py-0.5 text-right font-mono text-xs dark:border-zinc-700 dark:bg-zinc-900"
                        />
                        <span className="text-xs text-zinc-500">%</span>
                      </div>
                    </div>
                    <input
                      id={`line-batch-slider-${line.id}`}
                      type="range"
                      min={0}
                      max={100}
                      value={batchPct}
                      onChange={(e) =>
                        updateLine(
                          line.id,
                          "batchShare",
                          Number(e.target.value) / 100,
                        )
                      }
                      className="w-full accent-emerald-600"
                    />
                  </div>
                </div>
              </fieldset>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Changes save automatically to browser storage.
          </p>
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
          >
            <Calculator className="h-4 w-4" aria-hidden="true" />
            <span>Calculate savings</span>
          </button>
        </div>
      </form>

      {analysisResult && (
        <div
          aria-live="polite"
          className="space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-5 dark:border-emerald-900/60 dark:bg-emerald-950/25"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-zinc-950 dark:text-zinc-50">
              Live Deterministic Cost Preview
            </h3>
            <span className="text-xs text-zinc-600 dark:text-zinc-400">
              Full interactive charts &amp; top-3 model comparisons arrive Day 4
            </span>
          </div>

          <div className="grid gap-3 sm:grid-cols-4">
            <div className="rounded-lg border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Current monthly spend
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {formatUsd(analysisResult.headline.currentMonthlySpend)}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Optimized monthly spend
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                {formatUsd(analysisResult.headline.optimizedMonthlySpend)}
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Monthly savings
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                {formatUsd(analysisResult.headline.totalMonthlySavings)} (
                {analysisResult.headline.savingsPercent}%)
              </p>
            </div>
            <div className="rounded-lg border border-zinc-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Projected annual savings
              </p>
              <p className="mt-1 font-mono text-lg font-semibold text-zinc-950 dark:text-zinc-50">
                {formatUsd(analysisResult.headline.annualSavings)}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {analysisResult.lines.map((line) => (
              <div
                key={line.id}
                className="rounded-lg border border-zinc-200 bg-white p-3.5 text-sm dark:border-zinc-800 dark:bg-zinc-900"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-zinc-950 dark:text-zinc-50">
                    {line.name}:{" "}
                    <span className="font-mono text-xs text-zinc-600 dark:text-zinc-300">
                      {line.currentModel.displayName} &rarr;{" "}
                      {line.recommendedModel.displayName}
                    </span>
                  </p>
                  <p className="font-mono text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    {formatUsd(line.currentMonthlySpend)} &rarr;{" "}
                    {formatUsd(line.optimizedMonthlySpend)} (saves{" "}
                    {formatUsd(line.totalMonthlySavings)}/mo)
                  </p>
                </div>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
                  {line.reason}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
