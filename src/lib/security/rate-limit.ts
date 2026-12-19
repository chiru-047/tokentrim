import { getSupabaseAdminClient } from "@/lib/db/reports-store";

/**
 * IP rate limiting and UTC-day LLM spend cap enforcement for TokenTrim API routes.
 *
 * When SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured, spend caps also
 * persist to the `intake_daily_spend` table for durable multi-instance enforcement.
 * Otherwise, it falls back cleanly to the in-memory SpendCapStore for local dev/tests.
 */

export const RATE_LIMIT_MAX_REQUESTS = 10;
export const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 rolling hour
export const DEFAULT_HARD_DAILY_CAP_USD = 4.5;
export const MAX_ALLOWED_DAILY_CAP_USD = 4.5; // strictly below $5/day ceiling
export const DEFAULT_RESERVE_COST_USD = 0.01; // conservative pre-call reserve

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export interface SpendReserveDecision {
  allowed: boolean;
  dailyCapUsd: number;
  spentTodayUsd: number;
  remainingUsd: number;
  reservedUsd: number;
}

export interface SpendCapStore {
  getSpentForDate(utcDate: string): number;
  setSpentForDate(utcDate: string, amountUsd: number): void;
  reset(): void;
}

class InMemorySpendCapStore implements SpendCapStore {
  private readonly totalsByDate = new Map<string, number>();

  getSpentForDate(utcDate: string): number {
    return this.totalsByDate.get(utcDate) ?? 0;
  }

  setSpentForDate(utcDate: string, amountUsd: number): void {
    this.totalsByDate.set(utcDate, Math.max(0, amountUsd));
  }

  reset(): void {
    this.totalsByDate.clear();
  }
}

const ipTimestamps = new Map<string, number[]>();
let spendCapStore: SpendCapStore = new InMemorySpendCapStore();

export function getUtcDateKey(nowMs = Date.now()): string {
  return new Date(nowMs).toISOString().slice(0, 10);
}

/** Resolves the daily cap in USD, clamped so it never exceeds $4.50/day. */
export function getDailySpendCapUsd(): number {
  const raw = process.env.INTAKE_DAILY_CAP_USD;
  if (!raw) return DEFAULT_HARD_DAILY_CAP_USD;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return DEFAULT_HARD_DAILY_CAP_USD;
  }
  return Math.min(parsed, MAX_ALLOWED_DAILY_CAP_USD);
}

/** Extracts client IP from standard proxy headers without trusting spoofed arrays. */
export function extractClientIp(headers: Headers): string {
  const forwardedFor = headers.get("x-forwarded-for");
  if (forwardedFor) {
    const first = forwardedFor.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) return realIp;
  return "127.0.0.1";
}

/**
 * Checks and consumes 1 request slot in a rolling 1-hour window for the given IP
 * and route namespace (defaults to "intake").
 */
export function checkAndConsumeIpRateLimit(
  ip: string,
  nowMs = Date.now(),
  namespace = "intake",
): RateLimitDecision {
  const bucketKey = `${namespace}:${ip}`;
  const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
  const existing = ipTimestamps.get(bucketKey) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = active[0];
    const retryAfterMs = Math.max(1000, oldest + RATE_LIMIT_WINDOW_MS - nowMs);
    ipTimestamps.set(bucketKey, active);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  active.push(nowMs);
  ipTimestamps.set(bucketKey, active);
  return {
    allowed: true,
    remaining: Math.max(0, RATE_LIMIT_MAX_REQUESTS - active.length),
    retryAfterSeconds: 0,
  };
}

/**
 * Estimates worst-case USD cost of a single /api/intake call before firing it.
 * Uses conservative upper bounds (1,200 input tokens including prompt + 1,200 output tokens).
 */
export function estimateWorstCaseIntakeCostUsd(
  inputPricePer1M = 0.5,
  outputPricePer1M = 2.5,
): number {
  const worstCaseInputTokens = 1200;
  const worstCaseOutputTokens = 1200;
  const computed =
    (worstCaseInputTokens * inputPricePer1M +
      worstCaseOutputTokens * outputPricePer1M) /
    1_000_000;
  return Math.max(DEFAULT_RESERVE_COST_USD, Math.round(computed * 1e6) / 1e6);
}

/** Reserves worst-case cost against the UTC-day hard cap before calling the LLM. */
export function reserveDailySpend(
  estimatedCostUsd = DEFAULT_RESERVE_COST_USD,
  nowMs = Date.now(),
): SpendReserveDecision {
  const dailyCapUsd = getDailySpendCapUsd();
  const dateKey = getUtcDateKey(nowMs);
  const currentSpent = spendCapStore.getSpentForDate(dateKey);

  if (currentSpent + estimatedCostUsd > dailyCapUsd) {
    return {
      allowed: false,
      dailyCapUsd,
      spentTodayUsd: currentSpent,
      remainingUsd: Math.max(0, dailyCapUsd - currentSpent),
      reservedUsd: 0,
    };
  }

  const nextSpent = currentSpent + estimatedCostUsd;
  spendCapStore.setSpentForDate(dateKey, nextSpent);

  return {
    allowed: true,
    dailyCapUsd,
    spentTodayUsd: nextSpent,
    remainingUsd: Math.max(0, dailyCapUsd - nextSpent),
    reservedUsd: estimatedCostUsd,
  };
}

/** Reconciles reserved spend with actual LLM token usage once the response arrives. */
export function reconcileDailySpend(
  reservedUsd: number,
  actualCostUsd: number,
  nowMs = Date.now(),
): number {
  const dateKey = getUtcDateKey(nowMs);
  const current = spendCapStore.getSpentForDate(dateKey);
  const adjusted = Math.max(
    0,
    current - reservedUsd + Math.max(0, actualCostUsd),
  );
  spendCapStore.setSpentForDate(dateKey, adjusted);
  return adjusted;
}

/**
 * Durable Supabase-backed spend reservation via atomic Postgres RPC (`reserve_intake_spend`),
 * falling back cleanly to the in-memory SpendCapStore when Supabase is unconfigured or unavailable.
 */
export async function reserveDailySpendDurable(
  estimatedCostUsd = DEFAULT_RESERVE_COST_USD,
  nowMs = Date.now(),
): Promise<SpendReserveDecision> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return reserveDailySpend(estimatedCostUsd, nowMs);
  }

  const dailyCapUsd = getDailySpendCapUsd();
  const dateKey = getUtcDateKey(nowMs);

  try {
    const { data, error } = await client.rpc("reserve_intake_spend", {
      p_utc_day: dateKey,
      p_reserve: estimatedCostUsd,
      p_cap: dailyCapUsd,
    });

    if (error || !data) {
      return reserveDailySpend(estimatedCostUsd, nowMs);
    }

    const row = (Array.isArray(data) ? data[0] : data) as
      | { allowed?: boolean; spent_usd?: number | string }
      | undefined;

    if (!row || typeof row.allowed !== "boolean") {
      return reserveDailySpend(estimatedCostUsd, nowMs);
    }

    const spentTodayUsd = Math.max(0, Number(row.spent_usd ?? 0));
    spendCapStore.setSpentForDate(dateKey, spentTodayUsd);

    return {
      allowed: row.allowed,
      dailyCapUsd,
      spentTodayUsd,
      remainingUsd: Math.max(0, dailyCapUsd - spentTodayUsd),
      reservedUsd: row.allowed ? estimatedCostUsd : 0,
    };
  } catch {
    return reserveDailySpend(estimatedCostUsd, nowMs);
  }
}

/**
 * Reconciles durable Supabase spend counter atomically via `reconcile_intake_spend` RPC,
 * falling back cleanly to the in-memory SpendCapStore if unavailable.
 */
export async function reconcileDailySpendDurable(
  reservedUsd: number,
  actualCostUsd: number,
  nowMs = Date.now(),
): Promise<number> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return reconcileDailySpend(reservedUsd, actualCostUsd, nowMs);
  }

  const dateKey = getUtcDateKey(nowMs);
  try {
    const { data, error } = await client.rpc("reconcile_intake_spend", {
      p_utc_day: dateKey,
      p_reserved: reservedUsd,
      p_actual: actualCostUsd,
    });

    if (error || data === null || data === undefined) {
      return reconcileDailySpend(reservedUsd, actualCostUsd, nowMs);
    }

    const updatedSpent = Math.max(0, Number(data));
    spendCapStore.setSpentForDate(dateKey, updatedSpent);
    return updatedSpent;
  } catch {
    return reconcileDailySpend(reservedUsd, actualCostUsd, nowMs);
  }
}

/** Replaces the backing spend-cap store (e.g., durable DB adapter or mock in tests). */
export function setSpendCapStore(store: SpendCapStore): void {
  spendCapStore = store;
}

/** Resets rate limiter and spend cap state for deterministic unit tests. */
export function resetSecurityCountersForTests(): void {
  ipTimestamps.clear();
  spendCapStore.reset();
}
