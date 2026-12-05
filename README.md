# n8n-nodes-ultrathink-data v2.0.0 (Verified Community Node)

Zero-runtime-dependency declarative **n8n Verified Community Node** exposing **15** Ultrathink Labs pure-HTTP Data, Google UCP, & EU/US Compliance Edge API endpoints directly inside n8n Self-Hosted and n8n Cloud (including `usableAsTool: true` for n8n AI Agent workflows).

## Why This Node Passes n8n Cloud Verification
1. **Strictly Zero Runtime `dependencies`:** Uses n8n's built-in declarative HTTP routing (`requestDefaults` + `routing.request`), meeting n8n Cloud's sandboxing requirement.
2. **npm `--provenance` CI Built In:** `.github/workflows/publish-provenance.yml` runs a zero-dependency gate and publishes with `npm publish --provenance --access public` (`id-token: write`).
3. **AI-Agent Tool Ready:** Marked `usableAsTool: true` so n8n AI Agent nodes can call Google UCP audits, brand comparisons, HTS landed duty checks, EU BFSG statements, global GTIN recalls, SEO/GEO audits, Direct ATS jobs, and SEC Form 4 cash-buy checks natively.

## Authentication

Configure the **Ultrathink Labs Data API** (`ultrathinkApi`) credential in n8n:

- **Gateway Base URL:** `https://api.eurocompliancestudio.com` (default managed Cloudflare Edge Gateway, or your self-hosted gateway URL).
- **Ultrathink Gateway API Key:** Sent automatically via the `X-API-Key` header on every request and verified against `GET /v1/auth-check`.
- **RapidAPI Subscribers:** If you subscribed via [RapidAPI Hub](https://rapidapi.com/IanG-0DoZ8MW2-/api/ultrathink-edge-data-seo-geo-api/pricing), RapidAPI routes requests through RapidAPI's own proxy host using `X-RapidAPI-Key` and `X-RapidAPI-Host` headers rather than `X-API-Key` directly on `api.eurocompliancestudio.com` (use n8n's HTTP Request node with RapidAPI headers, or use a direct Ultrathink Gateway API key here).

## Operations Included (15)

### Core Data & Market Intelligence (10)
1. `seoGeoAudit` (`GET /v1/seo-geo-audit`) — Technical SEO & AI-Search (`/llms.txt` + `GPTBot`/`ClaudeBot`) 0–100 Auditor
2. `atsJobs` (`GET /v1/ats-jobs`) — Direct Greenhouse, Lever & Ashby Open Jobs
3. `enrichDomain` (`GET /v1/enrich-domain`) — B2B Domain Emails, Phones, Socials & 35+ Tech-Stack Fingerprints
4. `googleNews` (`GET /v1/google-news`) — Deduplicated Google News Articles & Publishers
5. `appStoreReviews` (`GET /v1/appstore-reviews`) — Live 2026 Apple App Store Reviews & Bug Signals
6. `podcastLeads` (`GET /v1/podcast-leads`) — Apple Podcasts `<itunes:email>` Host Booking Emails & RSS Feeds
7. `shopifyCatalog` (`GET /v1/shopify-catalog`) — Shopify Store Products, Discounts & Installed App Stack
8. `substackPosts` (`GET /v1/substack-posts`) — Substack Newsletter Archives & Engagement
9. `secForm4Buys` (`GET /v1/sec-form4-buys`) — SEC EDGAR Form 4 Code-P Executive Open-Market Cash Buys
10. `biotechCatalysts` (`GET /v1/biotech-catalysts`) — Active Industry Phase-3 Clinical Trial Catalysts

### v2.0 Agentic Commerce & Global Regulatory Compliance (5)
11. `ucpAudit` (`GET /v1/ucp-audit`) — Google Universal Commerce Protocol (`/.well-known/ucp`), Google A2A Agent Card, `/llms.txt` & AI Bot Access Auditor
12. `ucpCompare` (`GET /v1/ucp-compare`) — Head-to-Head Google UCP, A2A & GEO Comparison of Any Two Domains
13. `importDutyCalc` (`GET /v1/import-duty-calc`) — US/UK 10-Digit HTS Validation & Section 301 + MPF Landed Duty Calculator
14. `bfsgStatement` (`GET /v1/bfsg-statement`) — Live Website Scan & Localized EU EAA / German BFSG Accessibility Statement Generator (`en`/`de`/`fr`/`es`)
15. `globalRecalls` (`GET /v1/global-recalls`) — Global Product Safety Recalls by Keyword, Optional GTIN/EAN Barcode, and Registry Source (`ALL`, `FR` RappelConso, `US` CPSC, `EU` RASFF)

## Ready-to-Import n8n Workflow Templates

Browse all **14 ready-to-import n8n workflow templates** in [`ultrathink-labs-hub/n8n_templates/`](https://github.com/ijgc1020/ultrathink-labs-hub/tree/main/n8n_templates).

## Development & Publish Steps (`$0` Cost)
1. Install devDependencies and build locally:
   ```bash
   npm install
   npm run build
   ```
2. Push this repository to `https://github.com/ijgc1020/n8n-nodes-ultrathink-data`.
3. Add `NPM_TOKEN` as a GitHub Actions repository secret and create Release `v2.0.0` (triggers `.github/workflows/publish-provenance.yml`).
4. Submit the published npm package via the n8n Creator Portal (`https://creators.n8n.io`).
