# n8n-nodes-ultrathink-data (Verified Community Node)

Zero-runtime-dependency declarative **n8n Verified Community Node** exposing all 10 Ultrathink Labs Pure-HTTP Data & AI Intelligence endpoints directly inside n8n Self-Hosted and n8n Cloud (including `usableAsTool: true` for n8n AI Agent workflows!).

## Why This Node Passes n8n Cloud Verification
1. **Strictly Zero Runtime `dependencies`:** Uses n8n's built-in declarative HTTP routing (`requestDefaults` + `routing.request`), meeting n8n Cloud's sandboxing requirement.
2. **May 1, 2026 npm `--provenance` CI Built In:** `.github/workflows/publish-provenance.yml` runs a zero-dependency gate and publishes with `npm publish --provenance --access public` (`id-token: write`).
3. **AI-Agent Tool Ready:** Marked `usableAsTool: true` so n8n AI Agent nodes can call SEO/GEO audits, Direct ATS jobs, and SEC Form 4 cash-buy checks natively.

## Operations Included (10)
- `seoGeoAudit` — Technical SEO & AI-Search (`/llms.txt` + `GPTBot`/`ClaudeBot`) 0–100 Auditor
- `atsJobs` — Direct Greenhouse, Lever & Ashby Open Jobs
- `enrichDomain` — B2B Domain Emails, Phones, Socials & 35+ Tech-Stack Fingerprints
- `googleNews` — Deduplicated Google News Articles & Sentiment
- `appStoreReviews` — Live 2026 Apple App Store Reviews & Bug Signals
- `podcastLeads` — Apple Podcasts `<itunes:email>` Host Booking Emails & Transcripts
- `shopifyCatalog` — Shopify Store Products, Discounts & Installed App Stack
- `substackPosts` — Substack Newsletter Archives & Engagement
- `secForm4Buys` — SEC EDGAR Form 4 Code-P Executive Open-Market Cash Buys
- `biotechCatalysts` — Active Industry Phase-3 Clinical Trial Catalysts

## Publish Steps (`$0` Cost)
1. Push this folder to `https://github.com/ijgc1020/n8n-nodes-ultrathink-data`.
2. Add `NPM_TOKEN` as a GitHub Actions repository secret and create Release `v1.0.0` (triggers `publish-provenance.yml`).
3. Submit the published npm package via the n8n Creator Portal (`https://creators.n8n.io`), alongside our 10 free & paid workflow templates in `apify_actors/n8n_templates/`.
