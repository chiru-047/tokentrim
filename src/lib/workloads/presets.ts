import {
  MODEL_CATALOG,
  type ProviderId,
  type QualityRequirement,
  type TaskType,
  type WorkloadLineInput,
} from "@/lib/cost-engine";

export interface WorkloadFormLine extends WorkloadLineInput {
  id: string;
  name: string;
}

export interface WorkloadPreset {
  id: string;
  label: string;
  summary: string;
  lines: WorkloadFormLine[];
}

export const PROVIDER_LABELS: Record<ProviderId, string> = {
  openai: "OpenAI",
  anthropic: "Anthropic",
  google: "Google Gemini",
  mistral: "Mistral",
  deepseek: "DeepSeek",
  together: "Together AI (Llama)",
};

export const TASK_TYPE_OPTIONS: { value: TaskType; label: string }[] = [
  { value: "chat", label: "Chat / Support" },
  { value: "classification/extraction", label: "Classification / Extraction" },
  { value: "summarisation", label: "Summarisation" },
  { value: "code generation", label: "Code Generation" },
  { value: "RAG/Q&A", label: "RAG / Q&A" },
  { value: "agentic/multi-step", label: "Agentic / Multi-step" },
];

export const QUALITY_REQUIREMENT_OPTIONS: {
  value: QualityRequirement;
  label: string;
}[] = [
  { value: "must stay frontier", label: "Must stay frontier" },
  { value: "good enough is fine", label: "Good enough is fine" },
  { value: "cheapest that works", label: "Cheapest that works" },
];

export function getModelsForProvider(provider: ProviderId) {
  return MODEL_CATALOG.filter((m) => m.provider === provider);
}

export function createNewLineId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `line-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function createDefaultWorkloadLine(index = 1): WorkloadFormLine {
  return {
    id: `default-line-${index}`,
    name: index === 1 ? "Customer Support Chat" : `Workload Line ${index}`,
    provider: "openai",
    modelId: "gpt-5.4",
    requestsPerMonth: 100_000,
    avgInputTokens: 1_200,
    avgOutputTokens: 250,
    taskType: "chat",
    qualityRequirement: "good enough is fine",
    repeatedPrefixShare: 0.4,
    batchShare: 0,
  };
}

export const WORKLOAD_PRESETS: readonly WorkloadPreset[] = [
  {
    id: "b2b-support",
    label: "B2B Support Bot + Ticket Tagging",
    summary: "Real-time customer chat plus nightly batch classification",
    lines: [
      {
        id: "preset-support-1",
        name: "Live Support Chat",
        provider: "anthropic",
        modelId: "claude-opus-5-5",
        requestsPerMonth: 250_000,
        avgInputTokens: 1_800,
        avgOutputTokens: 320,
        taskType: "chat",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0.55,
        batchShare: 0,
      },
      {
        id: "preset-support-2",
        name: "Nightly Ticket Tagging",
        provider: "openai",
        modelId: "gpt-5.4",
        requestsPerMonth: 400_000,
        avgInputTokens: 900,
        avgOutputTokens: 80,
        taskType: "classification/extraction",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0.3,
        batchShare: 1,
      },
    ],
  },
  {
    id: "coding-assistant",
    label: "Coding Assistant + Code Review",
    summary: "Frontier IDE completions paired with PR summary reviews",
    lines: [
      {
        id: "preset-code-1",
        name: "IDE Code Generation",
        provider: "openai",
        modelId: "gpt-5.4",
        requestsPerMonth: 150_000,
        avgInputTokens: 3_000,
        avgOutputTokens: 600,
        taskType: "code generation",
        qualityRequirement: "must stay frontier",
        repeatedPrefixShare: 0.5,
        batchShare: 0,
      },
      {
        id: "preset-code-2",
        name: "PR Diff Summarisation",
        provider: "anthropic",
        modelId: "claude-sonnet-5-5",
        requestsPerMonth: 80_000,
        avgInputTokens: 4_500,
        avgOutputTokens: 400,
        taskType: "summarisation",
        qualityRequirement: "good enough is fine",
        repeatedPrefixShare: 0.2,
        batchShare: 0.4,
      },
    ],
  },
  {
    id: "already-optimized",
    label: "Already-Optimized Stack",
    summary: "Lean lightweight classification already running on Ministral 3B",
    lines: [
      {
        id: "preset-opt-1",
        name: "Event Classifier",
        provider: "mistral",
        modelId: "ministral-3b-latest",
        requestsPerMonth: 500_000,
        avgInputTokens: 600,
        avgOutputTokens: 50,
        taskType: "classification/extraction",
        qualityRequirement: "cheapest that works",
        repeatedPrefixShare: 0,
        batchShare: 0,
      },
    ],
  },
];
