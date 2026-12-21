# TokenTrim Go-To-Market Plan (`GTM.md`)

## Target Buyer & Trigger Moment

- **Target User:** Head of Engineering or Staff AI Engineer at a Series A or Series B B2B SaaS company (25 to 150 employees) spending **$8,000 to $40,000/month** on OpenAI, Anthropic, or Google Gemini APIs.
- **Trigger Moment:** Finance flags a 2.5x jump in monthly AI spend while preparing a board deck, or gross margins slip under 70% a few weeks after shipping a new RAG or agent feature.
- **Exact Search Queries:** `"how to cut anthropic claude api bill"`, `"openai prompt caching vs batch api savings calculator"`, `"claude opus vs sonnet vs deepseek production cost"`, `"llm token cost breakdown spreadsheet"`.

## Specific Channels & Communities

- **Engineering Communities:** Latent Space Discord (`#production-ai`), MLOps Community Slack (`#llm-ops`), Anthropic and OpenAI developer forums, and Hacker News (`Show HN`).
- **Newsletters & Curated X Lists:** Pragmatic Engineer, Latent Space, Simon Willison's blog, and active AI infra/FinOps X accounts (`@swyx`, `@simonw`, `@hwchase17`, `@aidan_mclau`).

## $0-Budget Plan: First 100 Users in 30 Days

1. **Days 1–7 (Public Audit Hooks):** Publish three real, anonymized cost audits (such as cutting a 250k-chat support stack by $42k/year) using live `/r/<slug>` links and `og:image` preview cards on Hacker News, `r/LocalLLaMA`, `r/SaaS`, and X.
2. **Days 8–18 (Community Cost Reviews):** When engineers post in MLOps Slack or Latent Space Discord asking why their token bill spiked, reply with a specific breakdown and a link they can tweak themselves.
3. **Days 19–30 (Direct Founder & Eng Lead Outreach):** Send 60 short, three-line cold emails to Series A/B engineering leads hiring for AI engineers. Skip pitch decks and send a pre-built audit modeling a typical support bot plus nightly ticket tagging job.

## Distribution Channel Only Meterline Can Execute

**Anonymized Gateway Benchmark Telemetry & Buyer Pool:** Because Meterline runs live proxy traffic across providers, only Meterline observes real production cache-hit rates, token ratios, and p95 latency across customers. Publishing a quarterly *"State of Production LLM Spend"* report from anonymized gateway data gives TokenTrim original benchmark numbers nobody else has, while feeding Meterline's committed-capacity buyer pool.

## Concrete Week-1 Targets

- **350** unique calculator visitors
- **120** completed workload calculations (`calculate_clicked`)
- **35** saved and shared `/r/<slug>` links
- **15** email captures (`>= $50/mo` savings tier)
- **4** discovery calls booked (`> $1,000/mo` Meterline tier)
