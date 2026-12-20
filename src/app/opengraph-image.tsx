import { ImageResponse } from "next/og";

export const alt = "TokenTrim — Deterministic LLM Cost Optimizer by Meterline";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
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
            justifyContent: "space-between",
            width: "100%",
          }}
        >
          <div
            style={{
              display: "flex",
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
              padding: "10px 22px",
              borderRadius: "9999px",
              backgroundColor: "#18181b",
              border: "1px solid #3f3f46",
              color: "#e4e4e7",
              fontSize: "20px",
              fontWeight: 600,
            }}
          >
            20 Verified Models &middot; 6 Providers
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "20px" }}>
          <div
            style={{
              display: "flex",
              fontSize: "68px",
              fontWeight: 800,
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
              color: "#ffffff",
            }}
          >
            Cut LLM API spend without guesswork.
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "30px",
              lineHeight: 1.35,
              color: "#a1a1aa",
            }}
          >
            Sequential deterministic math across Model Downgrade, Prompt Caching,
            Batch APIs, Smart Routing, and Committed Capacity.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            borderTop: "1px solid #27272a",
            paddingTop: "24px",
            fontSize: "22px",
            color: "#34d399",
            fontWeight: 600,
          }}
        >
          <span>100% Deterministic TypeScript Cost Engine</span>
          <span>tokentrim-fawn.vercel.app</span>
        </div>
      </div>
    ),
    {
      width: size.width,
      height: size.height,
    },
  );
}
