import { NextResponse } from "next/server";
import {
  IntakeRequestSchema,
  type IntakeApiResponse,
  extractWorkloadWithLlm,
  isAiIntakeDisabledServerSide,
  resolveIntakeProviderConfig,
} from "@/lib/intake";
import {
  checkAndConsumeIpRateLimit,
  estimateWorstCaseIntakeCostUsd,
  extractClientIp,
  reconcileDailySpendDurable,
  reserveDailySpendDurable,
} from "@/lib/security/rate-limit";

function fallbackJson(
  body: Extract<IntakeApiResponse, { ok: false }>,
  status: number,
  extraHeaders?: Record<string, string>,
): NextResponse<IntakeApiResponse> {
  return NextResponse.json(body, { status, headers: extraHeaders });
}

export async function POST(request: Request): Promise<NextResponse<IntakeApiResponse>> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return fallbackJson(
      {
        ok: false,
        fallback: true,
        error: "invalid_input",
        message: "Request body must be valid JSON.",
      },
      400,
    );
  }

  const parsedInput = IntakeRequestSchema.safeParse(rawBody);
  if (!parsedInput.success) {
    return fallbackJson(
      {
        ok: false,
        fallback: true,
        error: "invalid_input",
        message:
          parsedInput.error.issues[0]?.message ??
          "Invalid intake description.",
      },
      400,
    );
  }

  if (isAiIntakeDisabledServerSide()) {
    return fallbackJson(
      {
        ok: false,
        fallback: true,
        error: "ai_disabled",
        message:
          "AI intake is disabled by server configuration. Use the manual workload form below.",
      },
      503,
    );
  }

  if (!resolveIntakeProviderConfig()) {
    return fallbackJson(
      {
        ok: false,
        fallback: true,
        error: "ai_unavailable",
        message:
          "AI intake is unavailable in this environment (no LLM API key configured). Your description is preserved—use the manual form below.",
      },
      503,
    );
  }

  const clientIp = extractClientIp(request.headers);
  const rateLimit = checkAndConsumeIpRateLimit(clientIp);
  if (!rateLimit.allowed) {
    return fallbackJson(
      {
        ok: false,
        fallback: true,
        error: "rate_limited",
        message: `Rate limit reached (10 requests/hour per IP). Try again in ${Math.ceil(
          rateLimit.retryAfterSeconds / 60,
        )} minute(s) or use the manual form below.`,
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      429,
      { "Retry-After": String(rateLimit.retryAfterSeconds) },
    );
  }

  const estimatedReserveUsd = estimateWorstCaseIntakeCostUsd();
  const spendCheck = await reserveDailySpendDurable(estimatedReserveUsd);
  if (!spendCheck.allowed) {
    return fallbackJson(
      {
        ok: false,
        fallback: true,
        error: "daily_cap_reached",
        message:
          "Daily AI intake spend limit reached ($4.50/UTC day). Please use the manual workload form below—your typed text is preserved.",
      },
      429,
    );
  }

  const outcome = await extractWorkloadWithLlm(parsedInput.data.description);
  if (!outcome.ok) {
    // Release the reserved estimate on failed upstream call
    await reconcileDailySpendDurable(spendCheck.reservedUsd, 0);
    const status = outcome.error === "timeout" ? 504 : 502;
    return fallbackJson(
      {
        ok: false,
        fallback: true,
        error: outcome.error,
        message: outcome.message,
      },
      status,
    );
  }

  const updatedSpent = await reconcileDailySpendDurable(
    spendCheck.reservedUsd,
    outcome.actualCostUsd,
  );
  const remainingDailyBudgetUsd = Math.max(
    0,
    Math.round((spendCheck.dailyCapUsd - updatedSpent) * 10000) / 10000,
  );

  return NextResponse.json(
    {
      ok: true,
      mode: "llm",
      modelUsed: outcome.modelUsed,
      lines: outcome.extraction.lines,
      remainingDailyBudgetUsd,
    },
    { status: 200 },
  );
}
