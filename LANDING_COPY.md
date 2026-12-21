# TokenTrim Landing Page Copy (`LANDING_COPY.md`)

## Hero Section

- **Hero Headline (7 words):**
  Cut your LLM API spend without guesswork.

- **Hero Subheadline (19 words):**
  Compare 20 verified models, apply caching and batching safely, and quantify exact monthly savings before touching production code.

- **Primary CTA:**
  Calculate savings

- **Secondary Action (Plain-English Intake):**
  Extract Workload for Review

---

## Social Proof `[Mocked for assignment]`

> "We walked into Series B board prep with a $28k/month Anthropic bill. TokenTrim showed us how downgrading classification to Haiku 5.5, caching our system prompts, and routing 25% of simple chat turns cut spend by 61% without hurting CSAT."
> (Maya Lin, VP of Engineering at Northstar Support) `[Mocked for assignment]`

> "Every other LLM calculator gave us vague percentages. Seeing the exact non-double-counted math across batching and caching let our team ship the switch in one afternoon."
> (Devon Patel, Staff AI Engineer at LedgerFlow) `[Mocked for assignment]`

---

## Frequently Asked Questions (5 FAQs)

1. **Is my data stored?**
   Your workload inputs stay in your browser (`localStorage`) by default. We only write to our database when you explicitly click **Save & email my report** (storing your anonymous workload specs and calculated savings under a shareable `/r/<slug>` link, while keeping your email private and stripped from all public links). If you use the optional Plain-English Intake, your short description runs once to extract structured numbers and is never logged for model training.

2. **How accurate is this?**
   All numbers come from deterministic TypeScript math using verified December 2026 list prices across OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, and Together AI (`PRICING_SOURCES.md`). Levers run sequentially (model downgrade first, then prompt caching, then batch pricing on remaining non-cached spend) so discounts never double-count.

3. **Can I use TokenTrim without sending anything to an AI model?**
   Yes. Flip **Use manual form only (AI off)** at the top of the page, or skip straight to the Manual Workload Editor. All cost math, charts, and comparisons run locally in TypeScript with zero LLM calls.

4. **Why doesn't TokenTrim recommend the cheapest model for every task?**
   Small 3B to 8B models handle classification and extraction well, but fail more often on multi-step tool calling or complex code generation. Each of our 20 models is tier-rated per task (`MODEL_TIERS.md`), so selecting **Must stay frontier** or **Good enough is fine** protects quality.

5. **What happens if my stack is already well-optimized?**
   If TokenTrim finds less than $50/month in net savings, we say so plainly instead of padding fake savings, and offer an optional one-click alert if provider prices drop for your stack.
