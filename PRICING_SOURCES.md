# TokenTrim Official Pricing Sources (December 2026)

All prices below are in USD per 1,000,000 (1M) tokens and are mirrored 1:1 in `src/lib/cost-engine/models.ts`.

---

## OpenAI
checked 2026-12-17
gpt-5.4: input $2.50 / output $15.00 per 1M tokens https://platform.openai.com/docs/pricing
Prompt caching: write $2.50 / read $0.25 per 1M tokens https://platform.openai.com/docs/pricing checked 2026-12-17
gpt-5: input $1.25 / output $10.00 per 1M tokens https://openai.com/api/pricing
Prompt caching: write $1.25 / read $0.125 per 1M tokens https://platform.openai.com/docs/pricing checked 2026-12-17
gpt-5.4-mini: input $0.75 / output $4.50 per 1M tokens https://platform.openai.com/docs/pricing
Prompt caching: write $0.75 / read $0.075 per 1M tokens https://platform.openai.com/docs/pricing checked 2026-12-17
gpt-5.4-nano: input $0.20 / output $1.25 per 1M tokens https://platform.openai.com/docs/pricing
Prompt caching: write $0.20 / read $0.02 per 1M tokens https://platform.openai.com/docs/pricing checked 2026-12-17
- **Batch discount:** 50% off standard input and output token rates for 24-hour asynchronous Batch API jobs (`https://platform.openai.com/docs/pricing`).
- **Notes:** Standard context rates apply up to 272K input tokens on `gpt-5.4`. Prompt caching is automatic on eligible prefixes (>= 1,024 tokens); cache writes are billed at the standard input rate.

---

## Anthropic
checked 2026-12-17
claude-opus-5-5: input $4.00 / output $20.00 per 1M tokens https://docs.anthropic.com/en/docs/about-claude/pricing
Prompt caching: write $5.00 / read $0.20 per 1M tokens https://docs.anthropic.com/en/docs/about-claude/pricing checked 2026-12-17
claude-sonnet-5-5: input $2.00 / output $10.00 per 1M tokens https://docs.anthropic.com/en/docs/about-claude/pricing
Prompt caching: write $2.50 / read $0.10 per 1M tokens https://docs.anthropic.com/en/docs/about-claude/pricing checked 2026-12-17
claude-haiku-5-5: input $0.10 / output $0.50 per 1M tokens https://www.anthropic.com/pricing
Prompt caching: write $0.125 / read $0.01 per 1M tokens https://docs.anthropic.com/en/docs/about-claude/pricing checked 2026-12-17
- **Batch discount:** 50% off standard input and output token rates via Message Batches API (`https://docs.anthropic.com/en/docs/about-claude/pricing`).
- **Notes:** Cache write rates above reflect the default 5-minute TTL (1.25x base input); 1-hour TTL writes are 2x base input. `claude-haiku-5-5` rates shown are for standard prompts <= 100K tokens ($0.50/$2.50 above 100K).

---

## Google Gemini
checked 2026-12-17
gemini-4-carbon: input $4.00 / output $20.00 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
Prompt caching: write $4.00 / read $0.20 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing checked 2026-12-17
gemini-3.1-pro-preview: input $2.00 / output $12.00 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
Prompt caching: write $2.00 / read $0.20 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing checked 2026-12-17
gemini-3.8-flash: input $0.75 / output $3.75 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
Prompt caching: write $0.75 / read $0.075 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing checked 2026-12-17
gemini-3.5-flash-lite: input $0.30 / output $2.50 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing
Prompt caching: write $0.30 / read $0.03 per 1M tokens https://ai.google.dev/gemini-api/docs/pricing checked 2026-12-17
- **Batch discount:** 50% off standard Paid Tier input and output rates for asynchronous Batch API jobs (`https://ai.google.dev/gemini-api/docs/pricing`).
- **Notes:** `gemini-3.8-flash` reflects the active December 2026 rate ($0.75 / $3.75 through Dec 31, 2026; scheduled to move to $1.50 / $7.50 on Jan 1, 2027). `gemini-4-carbon` supports implicit caching at a 95% read discount ($0.20/1M); explicit cache writes on Gemini 4 models shift to 1.25x on Jan 12, 2027.

---

## Mistral
checked 2026-12-17
mistral-large-latest: input $0.70 / output $2.10 per 1M tokens https://docs.mistral.ai/getting-started/models/models_overview/
Prompt caching: write $0.70 / read $0.07 per 1M tokens https://docs.mistral.ai/getting-started/models/models_overview/ checked 2026-12-17
mistral-small-latest: input $0.15 / output $0.60 per 1M tokens https://mistral.ai/products/la-plateforme#pricing
Prompt caching: write $0.15 / read $0.15 per 1M tokens (not supported; billed at standard input) https://docs.mistral.ai/getting-started/models/models_overview/ checked 2026-12-17
ministral-8b-latest: input $0.15 / output $0.15 per 1M tokens https://docs.mistral.ai/getting-started/models/models_overview/
Prompt caching: write $0.15 / read $0.15 per 1M tokens (not supported; billed at standard input) https://docs.mistral.ai/getting-started/models/models_overview/ checked 2026-12-17
ministral-3b-latest: input $0.10 / output $0.10 per 1M tokens https://docs.mistral.ai/getting-started/models/models_overview/
Prompt caching: write $0.10 / read $0.10 per 1M tokens (not supported; billed at standard input) https://docs.mistral.ai/getting-started/models/models_overview/ checked 2026-12-17
- **Batch discount:** 50% off standard synchronous API rates via La Plateforme Batch API (`https://mistral.ai/products/la-plateforme#pricing`).
- **Notes:** Model IDs map to Mistral Large 4 (`mistral-large-latest`), Mistral Small 4 (`mistral-small-latest`), Ministral 3 8B (`ministral-8b-latest`), and Ministral 3 3B (`ministral-3b-latest`). Prompt caching is currently available on Mistral Large 4 only.

---

## DeepSeek
checked 2026-12-17
deepseek-v4-pro: input $1.32 / output $3.96 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing
Prompt caching: write $1.32 / read $0.044 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing checked 2026-12-17
deepseek-flash: input $0.30 / output $1.20 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing
Prompt caching: write $0.30 / read $0.006 per 1M tokens https://api-docs.deepseek.com/quick_start/pricing checked 2026-12-17
- **Batch discount:** 0% (DeepSeek does not offer a separate 50% Batch API discount; instead, DeepSeek applies an automatic 50% Off-Peak discount outside M–F 01:00–04:00 & 06:00–10:00 UTC: `$0.66 / $1.98` with `$0.022` cache hit for `deepseek-v4-pro`, and `$0.15 / $0.60` with `$0.003` cache hit for `deepseek-flash`).
- **Notes:** Legacy `deepseek-chat` and `deepseek-reasoner` aliases were succeeded by DeepSeek-V4 (`deepseek-flash` and `deepseek-v4-pro`). TokenTrim uses standard Peak rates in `models.ts` as the conservative baseline so monthly spend is never underestimated.

---

## Together AI (Open-Weight Llama)
checked 2026-12-17
meta-llama/Llama-3.3-70B-Instruct-Turbo: input $0.88 / output $0.88 per 1M tokens https://www.together.ai/pricing
Prompt caching: write $0.88 / read $0.88 per 1M tokens (not supported on serverless; billed at standard input) https://www.together.ai/pricing checked 2026-12-17
meta-llama/Llama-4-Scout-17B-16E-Instruct: input $0.18 / output $0.59 per 1M tokens https://www.together.ai/pricing
Prompt caching: write $0.18 / read $0.18 per 1M tokens (not supported on serverless; billed at standard input) https://www.together.ai/pricing checked 2026-12-17
meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo: input $0.18 / output $0.18 per 1M tokens https://www.together.ai/pricing
Prompt caching: write $0.18 / read $0.18 per 1M tokens (not supported on serverless; billed at standard input) https://www.together.ai/pricing checked 2026-12-17
- **Batch discount:** 50% off standard serverless token rates for 24-hour asynchronous Batch Inference (`https://www.together.ai/pricing`).
- **Notes:** Together AI was selected over Groq for open-weight Llama models because Groq moved Llama 3.1/3.3 self-serve pricing behind Enterprise Contact Sales, whereas Together AI publishes transparent serverless pay-as-you-go rates and a 50% Batch Inference discount.
