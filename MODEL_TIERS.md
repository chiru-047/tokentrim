# TokenTrim Model Quality Tiers (`MODEL_TIERS.md`)

Last verified: `2026-12-17`

TokenTrim assigns each of the **20 models** in `src/lib/cost-engine/models.ts` an explicit quality tier (`frontier`, `mid`, or `lightweight`) per workload `taskType`:

- `chat`
- `classification/extraction`
- `summarisation`
- `code generation`
- `RAG/Q&A`
- `agentic/multi-step`

These per-task tier placements determine **Model Downgrade** eligibility in the deterministic cost engine (`src/lib/cost-engine/calculator.ts`):
- `must stay frontier` → requires `frontier` tier for that `taskType`
- `good enough is fine` → accepts `frontier` or `mid` tier for that `taskType`
- `cheapest that works` → accepts `frontier`, `mid`, or `lightweight` tier for that `taskType`

---

## Reference Benchmarks & Official Documentation

1. **LMSYS Chatbot Arena (LMArena):** Blind human A/B preference Elo ratings for general chat, instruction following, and summarisation (`https://lmarena.ai`).
2. **SWE-bench Verified:** Real-world multi-file GitHub issue resolution for software engineering and agentic coding (`https://www.swebench.com`).
3. **LiveCodeBench:** Contamination-free algorithmic code generation across recent LeetCode, AtCoder, and Codeforces problems (`https://livecodebench.github.io`).
4. **MMLU-Pro:** 10-option multi-step academic and general reasoning benchmark (`https://huggingface.co/datasets/TIGER-Lab/MMLU-Pro`).
5. **Official Provider Model Guides:**
   - OpenAI Models & Pricing: `https://platform.openai.com/docs/pricing`
   - Anthropic Claude Pricing & Capabilities: `https://docs.anthropic.com/en/docs/about-claude/pricing`
   - Google Gemini API Docs: `https://ai.google.dev/gemini-api/docs/pricing`
   - Mistral Models Overview: `https://docs.mistral.ai/getting-started/models/models_overview/`
   - DeepSeek API Docs: `https://api-docs.deepseek.com/quick_start/pricing`
   - Together AI Serverless Catalog: `https://www.together.ai/pricing`

---

## Per-Task Quality Tier Matrix (20 Models)

| Provider | Model ID | Chat | Classification / Extraction | Summarisation | Code Generation | RAG / Q&A | Agentic / Multi-Step | Primary Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| OpenAI | `gpt-5.4` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | LMArena top tier, LiveCodeBench, MMLU-Pro, OpenAI docs |
| OpenAI | `gpt-5` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | LMArena, LiveCodeBench, MMLU-Pro, OpenAI docs |
| OpenAI | `gpt-5.4-mini` | `mid` | `frontier` | `frontier` | `mid` | `mid` | `mid` | OpenAI mini tier docs; high structured-output accuracy |
| OpenAI | `gpt-5.4-nano` | `lightweight` | `mid` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | OpenAI nano tier docs (built for extraction/classification) |
| Anthropic | `claude-opus-5-5` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | SWE-bench, LMArena top tier, Anthropic agentic docs |
| Anthropic | `claude-sonnet-5-5` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `mid` | SWE-bench, LMArena; engineering judgment on multi-step |
| Anthropic | `claude-haiku-5-5` | `lightweight` | `mid` | `mid` | `lightweight` | `lightweight` | `lightweight` | Anthropic speed/volume docs; strong concise summary |
| Google | `gemini-4-carbon` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | LMArena, SWE-bench, MMLU-Pro, Gemini Paid Tier docs |
| Google | `gemini-3.1-pro-preview` | `frontier` | `frontier` | `frontier` | `mid` | `frontier` | `mid` | LMArena, MMLU-Pro, long-context RAG strength |
| Google | `gemini-3.8-flash` | `mid` | `frontier` | `frontier` | `mid` | `mid` | `mid` | Gemini Flash agentic/balanced docs; strong RAG & summary |
| Google | `gemini-3.5-flash-lite` | `lightweight` | `mid` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | Gemini Flash-Lite docs (high-volume extraction) |
| Mistral | `mistral-large-latest` | `mid` | `frontier` | `frontier` | `mid` | `mid` | `mid` | MMLU-Pro, Mistral Large 4 docs |
| Mistral | `mistral-small-latest` | `lightweight` | `mid` | `mid` | `lightweight` | `lightweight` | `lightweight` | Mistral Small 4 docs |
| Mistral | `ministral-8b-latest` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | Mistral Ministral 3 8B edge docs |
| Mistral | `ministral-3b-latest` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | Mistral Ministral 3 3B edge docs |
| DeepSeek | `deepseek-v4-pro` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `mid` | LiveCodeBench, MMLU-Pro, DeepSeek-V4-Pro docs |
| DeepSeek | `deepseek-flash` | `mid` | `frontier` | `mid` | `mid` | `mid` | `lightweight` | DeepSeek-V4.1-Flash docs; strong cost/code ratio |
| Together | `meta-llama/Llama-3.3-70B-Instruct-Turbo` | `mid` | `frontier` | `mid` | `mid` | `mid` | `lightweight` | MMLU-Pro open-weights tier, Together AI docs |
| Together | `meta-llama/Llama-4-Scout-17B-16E-Instruct` | `lightweight` | `mid` | `mid` | `lightweight` | `lightweight` | `lightweight` | Together AI Llama-4 MoE docs |
| Together | `meta-llama/Meta-Llama-3.1-8B-Instruct-Turbo` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | `lightweight` | Together AI fast 8B serverless docs |

---

## Engineering Judgment Notes

Public benchmarks do not map 1:1 to every enterprise reliability requirement, so the following explicit engineering judgment rules are encoded in `models.ts`:

1. **Classification / Extraction promotes mid-tier models to `frontier`:**
   Tasks like JSON schema extraction, PII tagging, and intent routing saturate quickly on capable mid-tier models (`gpt-5.4-mini`, `gemini-3.8-flash`, `mistral-large-latest`, `deepseek-flash`, `Llama-3.3-70B-Instruct-Turbo`). Using a \$4/\$20 flagship model here yields negligible accuracy gains while multiplying spend 5x–20x, so strong mid-tier models are rated `frontier` for `classification/extraction` and nano/flash-lite/small models are rated `mid`.
2. **Agentic / Multi-Step requires strict tool-call reliability:**
   Tool-use loops amplify small per-step error rates exponentially ($0.95^{10} \approx 0.60$). Accordingly, only flagship reasoning models (`gpt-5.4`, `gpt-5`, `claude-opus-5-5`, `gemini-4-carbon`) are placed in `frontier` for `agentic/multi-step`. Models like `claude-sonnet-5-5`, `gemini-3.1-pro-preview`, and `deepseek-v4-pro` are placed in `mid` here even though they rank `frontier` on single-turn `chat` or `code generation`.
3. **Mistral Large 4 & Llama 3.3 70B placed in `mid` for open-ended chat/code/RAG:**
   While competitive with flagship models on MMLU-Pro and structured tasks, we conservatively classify `mistral-large-latest` and `Llama-3.3-70B-Instruct-Turbo` as `mid` for `chat`, `code generation`, and `RAG/Q&A` so users who select `must stay frontier` are never downgraded away from top LMArena/SWE-bench leaders.
4. **Smart Routing eligibility (`25%` of non-batch requests):**
   When a workload stays on a higher-tier model (e.g., `must stay frontier` on `chat` or `RAG/Q&A`), 25% of real-time (non-batch) turns—such as greetings, clarifications, and simple FAQ lookups—can safely be routed to that same provider's smallest model without degrading user-perceived quality. We intentionally disable automatic lightweight routing on `code generation` and `agentic/multi-step` where routing mistakes carry high risk.
