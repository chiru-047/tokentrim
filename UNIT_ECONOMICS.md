# TokenTrim Unit Economics (`UNIT_ECONOMICS.md`)

TokenTrim is a free, self-serve acquisition wedge for **Meterline's** Committed Capacity & Routing Gateway.

## Customer LTV Math

Take a typical converted Series A/B customer spending **$18,000/month** on LLM APIs at list price:

- **Revenue & Margin Spread:** Meterline pools volume commitments and handles cross-provider routing, cutting the customer's net bill by 20% (to $14,400/month) while retaining a **12% net platform margin** on managed spend. That produces **$1,728/month** in gross revenue per account ($20,736 ARR).
- **Contribution Margin:** Gateway hosting and telemetry cost roughly $128/month per account (~92% gross margin), leaving **$1,600/month** in contribution margin.
- **Churn & LTV:** Assuming **3.0% monthly logo churn** (33.3-month uncapped lifetime, conservatively capped at **24 months** for planning):
  - **Conservative 24-Month LTV** = `$1,600 × 24` = **$38,400** (uncapped LTV = $53,333).

## Estimated CAC by GTM Channel

- **Organic `/r/<slug>` Share Loop & X Cards:** $0 paid ad spend. At ~3 hours/week of content work (~$300/month imputed), expected CAC is **$75 to $150**.
- **Community Threads (MLOps Slack / Latent Space / HN):** $0 ad spend, yielding **$150 to $250 CAC** based on engineering time spent answering threads.
- **Targeted Cold Outbound:** 60 custom audits/month (~15 hours of founder time at $100/hr = $1,500) closing 2 to 3 customers puts CAC at **$500 to $750**.
- **Blended Expected CAC:** **~$350** per paying customer, giving an **LTV:CAC ratio above 100:1** and **under 1 month payback**.

## Funnel Conversion Math to Break Even

Monthly operating costs stay low: ~$15/month for Vercel, Supabase, and capped Gemini intake, plus ~$1,500/month in imputed founder outreach time:

- **Visitor -> Completed Calculation:** **35%**
- **Completed Calculation -> Saved Report / Lead:** **15%** (primarily `>= $50/mo` savings stacks)
- **Lead -> Booked Call (focused on `> $1,000/mo` tier):** **25%**
- **Booked Call -> Paying Meterline Customer:** **25%**
- **End-to-End Visitor -> Customer Conversion:** `0.35 × 0.15 × 0.25 × 0.25 =` **0.33%** (roughly 1 customer per 305 visitors; break-even on $350 CAC requires only 1 conversion per ~1,000 visitors).

## Path to $1M ARR in 18 Months

At **$20,736 ARR** per converted account ($1,728/month net revenue):

- **Active Accounts Needed:** `1,000,000 / 20,736 ≈` **49 active paying customers** (50 accounts for buffer).
- **Total Logos Needed Over 18 Months:** Factoring in 3% monthly churn (~12 churned accounts across the ramp), TokenTrim needs **62 closed customers** (**~3.5 new logos/month**).
- **Monthly Traffic Needed:** At 0.33% end-to-end conversion, 3.5 new customers/month requires **~1,060 unique visitors/month**, realistic with two shared `/r/<slug>` benchmark posts per month and steady community replies.
