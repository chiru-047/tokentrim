import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import { getReportsRepository } from "@/lib/db/reports-store";
import {
  CreateReportRequestSchema,
  MAX_REPORT_PAYLOAD_BYTES,
} from "@/lib/leads/schema";
import {
  checkAndConsumeIpRateLimit,
  extractClientIp,
} from "@/lib/security/rate-limit";

export function generatePublicSlug(): string {
  return randomBytes(8).toString("base64url").slice(0, 10);
}

export async function POST(request: Request) {
  const clientIp = extractClientIp(request.headers);
  const rateLimit = checkAndConsumeIpRateLimit(clientIp, Date.now(), "reports");
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "rate_limited",
        message: "Too many report save requests. Please try again later.",
        retryAfterSeconds: rateLimit.retryAfterSeconds,
      },
      {
        status: 429,
        headers: { "Retry-After": String(rateLimit.retryAfterSeconds) },
      },
    );
  }

  let rawText: string;
  try {
    rawText = await request.text();
  } catch {
    return NextResponse.json(
      { ok: false, error: "invalid_input", message: "Unable to read body." },
      { status: 400 },
    );
  }

  if (Buffer.byteLength(rawText, "utf8") > MAX_REPORT_PAYLOAD_BYTES) {
    return NextResponse.json(
      {
        ok: false,
        error: "payload_too_large",
        message: "Workload payload exceeds 64 KB limit.",
      },
      { status: 413 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = JSON.parse(rawText);
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: "invalid_input",
        message: "Request body must be valid JSON.",
      },
      { status: 400 },
    );
  }

  const parsed = CreateReportRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "invalid_input",
        message:
          parsed.error.issues[0]?.message ?? "Invalid workload lines payload.",
      },
      { status: 400 },
    );
  }

  // Always recompute deterministically server-side; ignore any client-supplied totals.
  const results = calculateWorkloadCost(parsed.data.lines);
  const slug = generatePublicSlug();

  const repo = getReportsRepository();
  const saved = await repo.createReport({
    publicSlug: slug,
    workload: parsed.data.lines,
    results,
  });

  if (!saved.ok) {
    const status = saved.code === "storage_not_configured" ? 503 : 500;
    return NextResponse.json(
      {
        ok: false,
        error: saved.code,
        message: saved.message,
      },
      { status },
    );
  }

  return NextResponse.json(
    {
      ok: true,
      slug: saved.data.publicSlug,
      reportUrl: `/r/${saved.data.publicSlug}`,
      savings: results.headline,
    },
    { status: 201 },
  );
}
