import {
  IntakeExtractionSchema,
  type IntakeErrorCode,
  type IntakeExtraction,
  normalizeKnownModelAliases,
} from "./schema";
import { INTAKE_SYSTEM_PROMPT, buildIntakeUserPrompt } from "./prompt";

export const INTAKE_TIMEOUT_MS = 8_000;
export const DEFAULT_GEMINI_INTAKE_MODEL = "gemini-3.1-flash-lite";
export const DEFAULT_OPENAI_INTAKE_MODEL = "gpt-6-luna";

export interface LlmIntakeSuccess {
  ok: true;
  extraction: IntakeExtraction;
  modelUsed: string;
  actualCostUsd: number;
}

export interface LlmIntakeFailure {
  ok: false;
  error: IntakeErrorCode;
  message: string;
}

export type LlmIntakeOutcome = LlmIntakeSuccess | LlmIntakeFailure;

/** Strips accidental markdown code fences around JSON output. */
export function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, "")
      .trim();
  }
  return trimmed;
}

/**
 * Parses raw LLM text output, maps explicit legacy aliases if present, and
 * validates strictly against IntakeExtractionSchema.
 */
export function parseIntakeJsonOutput(
  rawText: string,
): { ok: true; data: IntakeExtraction } | { ok: false; message: string } {
  const cleaned = stripJsonCodeFences(rawText);
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    return {
      ok: false,
      message:
        "Intake parser received malformed JSON from the model. Please use or edit the manual workload form.",
    };
  }

  const normalized = normalizeKnownModelAliases(parsed);
  const validated = IntakeExtractionSchema.safeParse(normalized);
  if (!validated.success) {
    const firstIssue = validated.error.issues[0];
    const pathLabel = firstIssue?.path?.join(".") || "payload";
    return {
      ok: false,
      message: `Extracted workload failed schema validation (${pathLabel}: ${firstIssue?.message ?? "invalid value"}). Please use the manual form.`,
    };
  }

  return { ok: true, data: validated.data };
}

export function isAiIntakeDisabledServerSide(): boolean {
  return process.env.DISABLE_AI_INTAKE?.toLowerCase() === "true";
}

export function resolveIntakeProviderConfig():
  | { provider: "gemini"; apiKey: string; model: string }
  | { provider: "openai"; apiKey: string; model: string }
  | null {
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const openaiKey = process.env.OPENAI_API_KEY?.trim();
  const modelOverride = process.env.INTAKE_MODEL?.trim();

  if (geminiKey) {
    return {
      provider: "gemini",
      apiKey: geminiKey,
      model: modelOverride || DEFAULT_GEMINI_INTAKE_MODEL,
    };
  }
  if (openaiKey) {
    return {
      provider: "openai",
      apiKey: openaiKey,
      model: modelOverride || DEFAULT_OPENAI_INTAKE_MODEL,
    };
  }
  return null;
}

async function callGeminiIntake(
  apiKey: string,
  model: string,
  description: string,
  signal: AbortSignal,
): Promise<LlmIntakeOutcome> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model,
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    signal,
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: INTAKE_SYSTEM_PROMPT }],
      },
      contents: [
        {
          role: "user",
          parts: [{ text: buildIntakeUserPrompt(description) }],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        maxOutputTokens: 1200,
        responseMimeType: "application/json",
      },
    }),
  });

  if (!response.ok) {
    return {
      ok: false,
      error: "extraction_failed",
      message:
        "Plain-English intake is temporarily unavailable. Your text is preserved—please review or fill in the manual form below.",
    };
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> };
    }>;
    usageMetadata?: {
      promptTokenCount?: number;
      candidatesTokenCount?: number;
    };
  };

  const rawText = payload.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return {
      ok: false,
      error: "extraction_failed",
      message:
        "Plain-English intake returned an empty response. Please use the manual form below.",
    };
  }

  const parsed = parseIntakeJsonOutput(rawText);
  if (!parsed.ok) {
    return {
      ok: false,
      error: "extraction_failed",
      message: parsed.message,
    };
  }

  const inputTokens = payload.usageMetadata?.promptTokenCount ?? 800;
  const outputTokens = payload.usageMetadata?.candidatesTokenCount ?? 400;
  // Conservative Gemini Flash-Lite accounting ($0.30/1M in, $2.50/1M out)
  const actualCostUsd = (inputTokens * 0.3 + outputTokens * 2.5) / 1_000_000;

  return {
    ok: true,
    extraction: parsed.data,
    modelUsed: model,
    actualCostUsd,
  };
}

async function callOpenAiIntake(
  apiKey: string,
  model: string,
  description: string,
  signal: AbortSignal,
): Promise<LlmIntakeOutcome> {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal,
    body: JSON.stringify({
      model,
      temperature: 0.1,
      max_tokens: 1200,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: INTAKE_SYSTEM_PROMPT },
        { role: "user", content: buildIntakeUserPrompt(description) },
      ],
    }),
  });

  if (!response.ok) {
    return {
      ok: false,
      error: "extraction_failed",
      message:
        "Plain-English intake is temporarily unavailable. Your text is preserved—please use the manual form below.",
    };
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const rawText = payload.choices?.[0]?.message?.content;
  if (!rawText) {
    return {
      ok: false,
      error: "extraction_failed",
      message:
        "Plain-English intake returned an empty response. Please use the manual form below.",
    };
  }

  const parsed = parseIntakeJsonOutput(rawText);
  if (!parsed.ok) {
    return {
      ok: false,
      error: "extraction_failed",
      message: parsed.message,
    };
  }

  const inputTokens = payload.usage?.prompt_tokens ?? 800;
  const outputTokens = payload.usage?.completion_tokens ?? 400;
  const actualCostUsd = (inputTokens * 0.25 + outputTokens * 1.5) / 1_000_000;

  return {
    ok: true,
    extraction: parsed.data,
    modelUsed: model,
    actualCostUsd,
  };
}

/**
 * Calls the configured server-side LLM provider with an 8-second AbortController
 * timeout and returns strict Zod-validated workload lines or a structured fallback.
 */
export async function extractWorkloadWithLlm(
  description: string,
): Promise<LlmIntakeOutcome> {
  if (isAiIntakeDisabledServerSide()) {
    return {
      ok: false,
      error: "ai_disabled",
      message:
        "AI intake is disabled by server configuration. Use the manual workload form below.",
    };
  }

  const config = resolveIntakeProviderConfig();
  if (!config) {
    return {
      ok: false,
      error: "ai_unavailable",
      message:
        "AI intake is not configured on this environment (missing API key). Your description is preserved—enter or adjust your workload in the manual form below.",
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), INTAKE_TIMEOUT_MS);

  try {
    if (config.provider === "gemini") {
      return await callGeminiIntake(
        config.apiKey,
        config.model,
        description,
        controller.signal,
      );
    }
    return await callOpenAiIntake(
      config.apiKey,
      config.model,
      description,
      controller.signal,
    );
  } catch (error) {
    const isTimeout =
      error instanceof Error &&
      (error.name === "AbortError" || error.message.includes("aborted"));
    return {
      ok: false,
      error: isTimeout ? "timeout" : "extraction_failed",
      message: isTimeout
        ? "Plain-English intake timed out after 8 seconds. Please use the manual workload form below."
        : "Plain-English intake failed unexpectedly. Your text is preserved—please use the manual workload form below.",
    };
  } finally {
    clearTimeout(timeout);
  }
}
