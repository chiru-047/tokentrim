export type SavingsTierId =
  | "meterline_priority"
  | "standard"
  | "alert_only";

export interface SavingsTierClassification {
  tier: SavingsTierId;
  alertOnly: boolean;
  headline: string;
  description: string;
  ctaLabel: string;
  badgeLabel: string;
}

export const PRIORITY_SAVINGS_THRESHOLD_USD = 1000;
export const ALERT_ONLY_SAVINGS_THRESHOLD_USD = 50;

/**
 * Classifies monthly dollar savings into one of three deterministic CTA tiers:
 * - > $1,000/mo: Meterline Committed Capacity & Routing Gateway priority offer
 * - $50 to $1,000/mo: Standard save & email report flow
 * - < $50/mo: Honest "already well-optimized" price-drop alert signup
 */
export function classifySavingsTier(
  monthlySavingsUsd: number,
): SavingsTierClassification {
  const safeSavings = Number.isFinite(monthlySavingsUsd)
    ? Math.max(0, monthlySavingsUsd)
    : 0;

  if (safeSavings > PRIORITY_SAVINGS_THRESHOLD_USD) {
    return {
      tier: "meterline_priority",
      alertOnly: false,
      badgeLabel: "High-Impact Savings (> $1,000/mo)",
      headline:
        "Unlock Meterline Committed Capacity & Automated Routing Gateway",
      description:
        "At this spend level, Meterline can lock in your 20% committed capacity discount across providers and deploy automated lightweight request routing without rewriting your app.",
      ctaLabel: "Save report & request Meterline call",
    };
  }

  if (safeSavings >= ALERT_ONLY_SAVINGS_THRESHOLD_USD) {
    return {
      tier: "standard",
      alertOnly: false,
      badgeLabel: "Actionable Optimization ($50–$1,000/mo)",
      headline: "Save & email my TokenTrim report",
      description:
        "Generate a shareable summary link and receive a copy of your deterministic cost breakdown and top model alternatives in your inbox.",
      ctaLabel: "Save & email my report",
    };
  }

  return {
    tier: "alert_only",
    alertOnly: true,
    badgeLabel: "Already Well-Optimized (< $50/mo)",
    headline: "Your stack is already well-optimized",
    description:
      "TokenTrim found under $50/month in additional savings on your current mix—we will not exaggerate gains. Leave your email if you want a lightweight alert when provider prices drop for your models.",
    ctaLabel: "Notify me when prices drop for my stack",
  };
}
