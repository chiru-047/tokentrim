import { Resend } from "resend";
import type { CostAnalysisResult } from "@/lib/cost-engine";

export interface SendReportEmailParams {
  toEmail: string;
  publicSlug: string;
  results: CostAnalysisResult;
  alertOnly: boolean;
  companyName?: string | null;
}

export interface SendReportEmailOutcome {
  emailSent: boolean;
  reason?: "email_not_configured" | "email_delivery_failed";
  message: string;
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatUsd(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function getPublicAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  const base = configured || "https://tokentrim-fawn.vercel.app";
  return base.replace(/\/+$/, "");
}

export function buildReportEmailContent(params: SendReportEmailParams): {
  subject: string;
  html: string;
  text: string;
  reportUrl: string;
} {
  const appUrl = getPublicAppUrl();
  const reportUrl = `${appUrl}/r/${encodeURIComponent(params.publicSlug)}`;
  const { headline, lines } = params.results;
  const topLine = lines[0];

  if (params.alertOnly) {
    const subject = "TokenTrim: Price-drop alerts enabled for your LLM stack";
    const safeReportUrl = escapeHtml(reportUrl);
    const safeCompany = params.companyName
      ? ` for ${escapeHtml(params.companyName)}`
      : "";
    const text = [
      `Your TokenTrim price-drop alert${params.companyName ? ` for ${params.companyName}` : ""} is active.`,
      "",
      `Current monthly baseline: ${formatUsd(headline.currentMonthlySpend)}`,
      `Optimized monthly estimate: ${formatUsd(headline.optimizedMonthlySpend)}`,
      `View your saved snapshot: ${reportUrl}`,
    ].join("\n");

    const html = `<!doctype html>
<html lang="en">
  <body style="font-family: Arial, sans-serif; color: #18181b; line-height: 1.5; max-width: 600px; margin: 0 auto; padding: 24px;">
    <h2 style="margin-top: 0;">TokenTrim Price-Drop Alerts Active</h2>
    <p>Your LLM stack${safeCompany} is already well-optimized based on December 2026 pricing. We saved your baseline snapshot and will notify you if provider rates drop for your models.</p>
    <p><strong>Current monthly baseline:</strong> ${escapeHtml(formatUsd(headline.currentMonthlySpend))}<br/>
    <strong>Optimized estimate:</strong> ${escapeHtml(formatUsd(headline.optimizedMonthlySpend))}</p>
    <p><a href="${safeReportUrl}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">View Saved Snapshot</a></p>
  </body>
</html>`;

    return { subject, html, text, reportUrl };
  }

  const annualStr = formatUsd(headline.annualSavings);
  const currentStr = formatUsd(headline.currentMonthlySpend);
  const optimizedStr = formatUsd(headline.optimizedMonthlySpend);
  const topRecommendation = topLine
    ? `${topLine.currentModel.displayName} -> ${topLine.recommendedModel.displayName} (saves ${formatUsd(topLine.totalMonthlySavings)}/mo)`
    : "See full report breakdown";

  const subject = `Your TokenTrim LLM Cost Report: Save ${annualStr}/year`;
  const safeReportUrl = escapeHtml(reportUrl);
  const safeCompanyLine = params.companyName
    ? `<p>Prepared for <strong>${escapeHtml(params.companyName)}</strong>.</p>`
    : "";

  const text = [
    `TokenTrim LLM Cost Optimization Report`,
    params.companyName ? `Prepared for: ${params.companyName}` : "",
    "",
    `Current Monthly Spend: ${currentStr}`,
    `Optimized Monthly Spend: ${optimizedStr}`,
    `Projected Annual Savings: ${annualStr} (${headline.savingsPercent}% reduction)`,
    `Top Recommendation: ${topRecommendation}`,
    "",
    `View full report: ${reportUrl}`,
  ]
    .filter(Boolean)
    .join("\n");

  const html = `<!doctype html>
<html lang="en">
  <body style="font-family: Arial, sans-serif; color: #18181b; line-height: 1.5; max-width: 600px; margin: 0 auto; padding: 24px;">
    <h2 style="margin-top: 0;">Your TokenTrim Cost Optimization Report</h2>
    ${safeCompanyLine}
    <table style="width: 100%; border-collapse: collapse; margin: 16px 0;">
      <tr>
        <td style="padding: 8px 12px; border: 1px solid #e4e4e7;"><strong>Current Monthly Spend</strong></td>
        <td style="padding: 8px 12px; border: 1px solid #e4e4e7;">${escapeHtml(currentStr)}</td>
      </tr>
      <tr>
        <td style="padding: 8px 12px; border: 1px solid #e4e4e7;"><strong>Optimized Monthly Spend</strong></td>
        <td style="padding: 8px 12px; border: 1px solid #e4e4e7; color: #059669;"><strong>${escapeHtml(optimizedStr)}</strong></td>
      </tr>
      <tr>
        <td style="padding: 8px 12px; border: 1px solid #e4e4e7;"><strong>Projected Annual Savings</strong></td>
        <td style="padding: 8px 12px; border: 1px solid #e4e4e7; color: #059669;"><strong>${escapeHtml(annualStr)} (${escapeHtml(String(headline.savingsPercent))}%)</strong></td>
      </tr>
    </table>
    <p><strong>Top switch:</strong> ${escapeHtml(topRecommendation)}</p>
    <p><a href="${safeReportUrl}" style="display: inline-block; background: #059669; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 8px; font-weight: 600;">Open Shareable Report</a></p>
    <p style="font-size: 12px; color: #71717a;">Deterministic calculations by TokenTrim (Meterline).</p>
  </body>
</html>`;

  return { subject, html, text, reportUrl };
}

export async function sendReportEmail(
  params: SendReportEmailParams,
): Promise<SendReportEmailOutcome> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() || "TokenTrim <reports@tokentrim.dev>";

  if (!apiKey) {
    return {
      emailSent: false,
      reason: "email_not_configured",
      message:
        "Report saved, but email delivery is not configured yet (missing RESEND_API_KEY). You can copy your report link directly.",
    };
  }

  const content = buildReportEmailContent(params);

  try {
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from: fromEmail,
      to: [params.toEmail],
      subject: content.subject,
      html: content.html,
      text: content.text,
    });

    if (error) {
      return {
        emailSent: false,
        reason: "email_delivery_failed",
        message:
          "Report saved, but transactional email delivery failed. You can still open or copy your report link below.",
      };
    }

    return {
      emailSent: true,
      message: `Report summary emailed to ${params.toEmail}.`,
    };
  } catch {
    return {
      emailSent: false,
      reason: "email_delivery_failed",
      message:
        "Report saved, but transactional email delivery encountered an error. You can still open or copy your report link below.",
    };
  }
}
