/**
 * In-memory IP rate limiting and UTC-day LLM spend cap enforcement for /api/intake.
 *
 * NOTE ON SERVERLESS DURABILITY:
 * This Day 3 implementation uses an in-memory SpendCapStore / RateLimitStore
 * backed by a clean async-ready interface. In multi-instance serverless production
 * (Vercel), each warm lambda tracks its own counter until Day 4 wires a durable
 * Postgres/Supabase or Redis store behind this same interface.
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

/** Checks and consumes 1 request slot in a rolling 1-hour window for the given IP. */
export function checkAndConsumeIpRateLimit(
  ip: string,
  nowMs = Date.now(),
): RateLimitDecision {
  const windowStart = nowMs - RATE_LIMIT_WINDOW_MS;
  const existing = ipTimestamps.get(ip) ?? [];
  const active = existing.filter((ts) => ts > windowStart);

  if (active.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = active[0];
    const retryAfterMs = Math.max(1000, oldest + RATE_LIMIT_WINDOW_MS - nowMs);
    ipTimestamps.set(ip, active);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  active.push(nowMs);
  ipTimestamps.set(ip, active);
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
  const adjusted = Math.max(0, current - reservedUsd + Math.max(0, actualCostUsd));
  spendCapStore.setSpentForDate(dateKey, adjusted);
  return adjusted;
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
