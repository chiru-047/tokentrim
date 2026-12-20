import { ImageResponse } from "next/og";
import {
  formatOgSummary,
  getPublicReportBySlug,
} from "@/lib/reports/public-report";

export const size = {
  width: 1200,
  height: 630,
};

export async function GET(
  _request: Request,
  context: RouteContext<"/api/og/[slug]">,
) {
  const { slug } = await context.params;
  const report = await getPublicReportBySlug(slug);

  if (!report) {
    return new ImageResponse(
      (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "64px",
            backgroundColor: "#09090b",
            color: "#fafafa",
            fontFamily: "sans-serif",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "14px",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "10px 20px",
                borderRadius: "9999px",
                backgroundColor: "#064e3b",
                border: "1px solid #10b981",
                color: "#a7f3d0",
                fontSize: "22px",
                fontWeight: 600,
              }}
            >
              TokenTrim by Meterline
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
            <div
              style={{
                display: "flex",
                fontSize: "62px",
                fontWeight: 700,
                lineHeight: 1.1,
                letterSpacing: "-0.02em",
              }}
            >
              Deterministic LLM Cost Audit
            </div>
            <div
              style={{
                display: "flex",
                fontSize: "30px",
                color: "#a1a1aa",
              }}
            >
              Cut LLM API spend across 20 verified December 2026 models without guesswork.
            </div>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              fontSize: "22px",
              color: "#71717a",
            }}
          >
            <span>100% deterministic TypeScript pricing math</span>
            <span>tokentrim-fawn.vercel.app</span>
          </div>
        </div>
      ),
      {
        width: size.width,
        height: size.height,
        headers: {
          "Cache-Control": "public, max-age=300",
        },
      },
    );
  }

  const summary = formatOgSummary(report);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "58px 64px",
          backgroundColor: "#09090b",
          color: "#fafafa",
          fontFamily: "sans-serif",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: "9999px",
              backgroundColor: "#064e3b",
              border: "1px solid #10b981",
              color: "#a7f3d0",
              fontSize: "22px",
              fontWeight: 600,
            }}
          >
            TokenTrim by Meterline
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              padding: "10px 22px",
              borderRadius: "9999px",
              backgroundColor: "#047857",
              color: "#ffffff",
              fontSize: "22px",
              fontWeight: 700,
            }}
          >
            {summary.badgeText}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "76px",
              fontWeight: 800,
              lineHeight: 1.05,
              letterSpacing: "-0.03em",
              color: "#34d399",
            }}
          >
            {summary.headlineSavingsText}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "38px",
              fontWeight: 600,
              color: "#f4f4f5",
            }}
          >
            {summary.monthlyTransitionText}
          </div>

          <div
            style={{
              display: "flex",
              fontSize: "26px",
              color: "#a1a1aa",
              marginTop: "6px",
            }}
          >
            {summary.primarySwitchText}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid #27272a",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#a1a1aa",
          }}
        >
          <span>Deterministic December 2026 Audit &middot; Zero PII</span>
          <span style={{ color: "#34d399", fontWeight: 600 }}>
            tokentrim-fawn.vercel.app
          </span>
        </div>
      </div>
    ),
    {
      width: size.width,
      height: size.height,
      headers: {
        "Cache-Control": "public, max-age=3600",
      },
    },
  );
}
