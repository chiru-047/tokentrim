import { NextResponse } from "next/server";
import { calculateWorkloadCost } from "@/lib/cost-engine";
import {
  getReportsRepository,
  type StoredReportRecord,
} from "@/lib/db/reports-store";
import { sendReportEmail } from "@/lib/email/resend";
import {
  CreateLeadRequestSchema,
  MAX_REPORT_PAYLOAD_BYTES,
} from "@/lib/leads/schema";
import {
  checkAndConsumeIpRateLimit,
  extractClientIp,
} from "@/lib/security/rate-limit";
import { generatePublicSlug } from "@/app/api/reports/route";

export async function POST(request: Request) {
  const clientIp = extractClientIp(request.headers);
  const rateLimit = checkAndConsumeIpRateLimit(clientIp, Date.now(), "leads");
  if (!rateLimit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        error: "rate_limited",
        message: "Too many submissions from this IP. Please try again later.",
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
        message: "Request payload exceeds 64 KB limit.",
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

  const parsed = CreateLeadRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        ok: false,
        error: "invalid_input",
        message:
          parsed.error.issues[0]?.message ?? "Invalid lead submission fields.",
      },
      { status: 400 },
    );
  }

  const repo = getReportsRepository();
  const input = parsed.data;
  let reportRecord: StoredReportRecord | null = null;

  if (input.reportSlug) {
    const existing = await repo.getReportBySlug(input.reportSlug);
    if (existing.ok) {
      reportRecord = existing.data;
    } else if (existing.code === "storage_not_configured") {
      return NextResponse.json(
        { ok: false, error: existing.code, message: existing.message },
        { status: 503 },
      );
    } else if (!input.lines) {
      return NextResponse.json(
        { ok: false, error: existing.code, message: existing.message },
        { status: existing.code === "not_found" ? 404 : 500 },
      );
    }
  }

  if (!reportRecord && input.lines) {
    // Recompute deterministically server-side before saving the report
    const results = calculateWorkloadCost(input.lines);
    const created = await repo.createReport({
      publicSlug: generatePublicSlug(),
      workload: input.lines,
      results,
    });
    if (!created.ok) {
      return NextResponse.json(
        { ok: false, error: created.code, message: created.message },
        { status: created.code === "storage_not_configured" ? 503 : 500 },
      );
    }
    reportRecord = created.data;
  }

  if (!reportRecord) {
    return NextResponse.json(
      {
        ok: false,
        error: "invalid_input",
        message: "Unable to resolve or create report for this submission.",
      },
      { status: 400 },
    );
  }

  const leadResult = await repo.createLead({
    reportId: reportRecord.id,
    email: input.email,
    companyName: input.companyName || null,
    role: input.role || null,
    monthlySpendBand: input.monthlySpendBand ?? null,
    alertOnly: input.alertOnly,
  });

  if (!leadResult.ok) {
    return NextResponse.json(
      { ok: false, error: leadResult.code, message: leadResult.message },
      { status: leadResult.code === "storage_not_configured" ? 503 : 500 },
    );
  }

  const emailOutcome = await sendReportEmail({
    toEmail: input.email,
    publicSlug: reportRecord.publicSlug,
    results: reportRecord.results,
    alertOnly: input.alertOnly,
    companyName: input.companyName || null,
  });

  return NextResponse.json(
    {
      ok: true,
      slug: reportRecord.publicSlug,
      reportUrl: `/r/${reportRecord.publicSlug}`,
      alertOnly: input.alertOnly,
      emailSent: emailOutcome.emailSent,
      emailStatusMessage: emailOutcome.message,
    },
    { status: 201 },
  );
}
