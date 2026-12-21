# TokenTrim Metrics & Instrumentation (`METRICS.md`)

## North Star Metric

**Qualified Savings Reports Generated per Week (`qualified_reports_weekly`)**: the weekly count of saved or emailed TokenTrim reports that find **>= $50/month in deterministic savings**, with a priority segment for **> $1,000/month** Meterline-qualified stacks.

### Why DAU Is the Wrong Metric
TokenTrim is an episodic cost audit tool, not a daily habit product. Engineering leads open it when an AI bill spikes, before launching a new feature, or during quarterly margin reviews. Chasing Daily Active Users (DAU) would push us toward noisy alerts and gimmicks instead of accurate audits that turn into Meterline committed-capacity deals.

---

## 3 Input Metrics Driving the North Star

1. **Calculation Completion Rate (`calculate_clicked / landing_visitors`):** Shows whether Plain-English Intake (`Extract -> Review -> Confirm`) and one-click presets get visitors all the way to a finished cost breakdown.
2. **Share & Viral Loop Rate (`public_report_shares / completed_calculations`):** Tracks `/r/<slug>` link copies, `Share on X` clicks, and referral visits coming back from shared reports.
3. **Report-to-Lead Conversion Rate (`leads_captured / completed_calculations`):** Measures trust in the math across all three tiers (`<$50/mo` price-drop alerts, `$50–$1,000/mo` saved reports, and `>$1,000/mo` Meterline call requests).

---

## First Events to Instrument

- `landing_viewed` (referrer, UTM or shared-slug source)
- `intake_parsed` (`mode: "llm" | "fallback"`, `lines_count`, `ai_disabled`)
- `workload_calculated` (`lines_count`, `monthly_savings_band`, `preset_used`)
- `report_saved` (`slug`, `savings_tier`: `alert_only | standard | meterline_priority`)
- `lead_submitted` (`savings_tier`, `email_sent`)
- `public_report_shared` (`slug`, `channel`: `copy_link | x_intent`)

---

## Pivot / Direction-Change Threshold

After **500 unique visitors** (or 4 weeks post-launch):
- If **Calculation Completion Rate < 15%**, visitors are stalling on form inputs. Strip the landing view down to a two-field instant calculator (current model + monthly spend) before revealing prefix and batch sliders.
- If **Report-to-Lead Conversion Rate < 3%** among `> $1,000/mo` savings audits, a static web report isn't enough to earn engineering trust. Pivot to a CLI log analyzer (`npx tokentrim analyze`) that reads real OpenAI and Anthropic usage exports directly.
