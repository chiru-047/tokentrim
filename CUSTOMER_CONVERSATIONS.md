# Customer Conversations

## 1. Karthik (Solo Indie Builder)

- **Role:** Indie hacker / solo founder
- **Stage:** Bootstrapped side project (~40 paying users)
- **Monthly LLM spend:** ~$180 to $230/mo (mostly Anthropic, some OpenAI)
- **Date:** Dec 18, 2026 (12 min Discord call)

Karthik runs a small invoice and PDF extraction web app built on Next.js. He picked Claude Sonnet early on because cheaper models kept breaking his JSON output last year, and he never circled back to re-test newer lightweight models.

**Direct quotes:**
> "Tbh I just look at the Stripe payout and the Anthropic bill at the end of the month. I have zero clue what my average output token count is."
>
> "I kept getting weird JSON breaks when I tried cheaper models last year, so I just left Sonnet hardcoded everywhere and forgot about it."
>
> "Wait, what does repeated prefix share even mean? Oh, like my big system prompt? I thought caching was only for long chat threads."
>
> "I liked that it flagged the numbers it guessed after I typed my setup in plain English. Made it feel less like a black box."

**Most surprising thing:** He sends a 2,000-token system prompt and JSON schema on every single extraction call, yet left prompt caching off because he assumed caching only applied to multi-turn chat history.

**What changed in TokenTrim:** Added a short helper line right under the `repeatedPrefixShare` slider in `WorkloadForm.tsx` explaining that static system prompts and tool schemas at the top of a request count as cacheable repeated prefix.

---

## 2. Devansh P. (Senior Backend Engineer)

- **Role:** Senior Backend Engineer
- **Stage:** Seed-stage B2B SaaS (14-person team)
- **Monthly LLM spend:** ~$3,400/mo (OpenAI + Anthropic)
- **Date:** Dec 19, 2026 (15 min Google Meet)

Devansh maintains two production flows: a customer-facing docs Q&A bot and a nightly cron job that tags support tickets and writes short summaries. Their founder asked engineering to trim API spend ahead of their next runway review.

**Direct quotes:**
> "Whenever a tool tells me I can save 70% by swapping models, I immediately assume it's going to wreck our edge cases and cost me three days of bug reports."
>
> "We never bothered turning on the batch API for the nightly ticket job. We didn't need real-time answers, I just never sat down to check if it was worth a sprint ticket."
>
> "Showing the top three model options with trade-offs is way better than one magic pick. And yeah, I'd actually drop that public link in our eng Slack since it doesn't leak our company name or my email."
>
> "On the 20% committed discount thing, I'd want to know lock-in terms before booking a call."

**Most surprising thing:** Even at $3.4k/month, nobody on his team had enabled 24-hour batching for a job that literally runs at 2 AM while everyone sleeps, mainly because nobody had put a concrete dollar number next to the effort.

**What changed in TokenTrim:** Added a brief rollout note inside `ResultsDashboard.tsx` recommending teams test suggested model downgrades on a small shadow-traffic eval set before cutting over 100% of live traffic.

---

## 3. Prateek (Freelance Automation Dev)

- **Role:** Freelance AI / automation developer
- **Stage:** Solo consultancy managing bots for 6 SMB clients
- **Monthly LLM spend:** ~$550/mo across client keys (OpenAI, Gemini, OpenRouter)
- **Date:** Dec 20, 2026 (11 min phone call)

Prateek builds WhatsApp support bots and lead-qualification flows for small businesses on fixed monthly retainers. If a client's token bill spikes, it eats straight into his margin, so he already runs Flash-Lite and small models on most simple tasks.

**Direct quotes:**
> "First thing I did on your site was plug in my cheapest Gemini Flash-Lite bot to see if it would fake some huge savings number."
>
> "When it actually told me I was already optimized and savings were under $50, I stopped rolling my eyes and tested one of my older GPT-4o client bots."
>
> "Most calculators stack every discount on top of the original price so the final savings look like 95%. Explaining the order of the math makes it way easier to show a client."
>
> "Only gripe is I wish I could paste my OpenRouter CSV directly instead of typing lines."

**Most surprising thing:** He intentionally tried to break the calculator with an already-cheap stack first. Seeing the tool refuse to exaggerate savings mattered more to him than the headline dollar figure.

**What changed in TokenTrim:** Kept the under-$50 "already well-optimized" state untouched without padding hypothetical committed discounts, kept the sequential lever-order note visible on both the dashboard and `/r/[slug]`, and added billing CSV import to the post-v1 roadmap in `README.md`.
